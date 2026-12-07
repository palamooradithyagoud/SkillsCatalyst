import ipaddress
import os
import time
import logging
import threading
import uuid
from abc import ABC, abstractmethod
from collections import defaultdict
from typing import Dict, List, Tuple, Optional
from fastapi import Request, HTTPException, status
from backend.services.auth_service import get_optional_user_id
from backend.services.cache_service import get_redis_client

logger = logging.getLogger("skillscatalyst.ratelimiter")

# Configurable RPM limits
RATE_LIMIT_AI_RPM = int(os.getenv("RATE_LIMIT_AI_RPM", "30"))
RATE_LIMIT_RESUME_RPM = int(os.getenv("RATE_LIMIT_RESUME_RPM", "10"))
RATE_LIMIT_PAYMENT_RPM = int(os.getenv("RATE_LIMIT_PAYMENT_RPM", "15"))
RATE_LIMIT_AUTH_RPM = int(os.getenv("RATE_LIMIT_AUTH_RPM", "15"))
RATE_LIMIT_SEARCH_RPM = int(os.getenv("RATE_LIMIT_SEARCH_RPM", "60"))
RATE_LIMIT_DEFAULT_RPM = int(os.getenv("RATE_LIMIT_DEFAULT_RPM", "120"))

TRUSTED_PROXIES = set(
    filter(None, [p.strip() for p in os.getenv("TRUSTED_PROXIES", "127.0.0.0/8,::1/128,10.0.0.0/8,100.64.0.0/10,172.16.0.0/12,192.168.0.0/16").split(",")])
)

_LUA_RATE_LIMIT = """
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window_start = tonumber(ARGV[2])
local max_req = tonumber(ARGV[3])
local window_sec = tonumber(ARGV[4])
local member = ARGV[5]

redis.call('ZREMRANGEBYSCORE', key, '-inf', window_start)
local current_count = tonumber(redis.call('ZCARD', key))
if current_count >= max_req then
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    local oldest_ts = now
    if oldest and #oldest >= 2 then
        oldest_ts = tonumber(oldest[2])
    end
    local retry_after = math.floor(oldest_ts + window_sec - now)
    if retry_after < 1 then
        retry_after = 1
    end
    return {0, retry_after}
end

redis.call('ZADD', key, now, member)
redis.call('EXPIRE', key, window_sec + 5)
return {1, 0}
"""


def _normalize_ip(raw_ip: Optional[str]) -> Optional[str]:
    """Extracts and validates an IPv4/IPv6 address string (stripping optional [brackets]:port)."""
    if not raw_ip:
        return None
    s = str(raw_ip).strip()
    if not s:
        return None

    # Handle bracketed IPv6 e.g. "[::1]:8080" or "[::1]"
    if s.startswith("["):
        end = s.find("]")
        if end != -1:
            s = s[1:end]
    elif s.count(":") == 1 and "." in s:
        # Handle IPv4 with port e.g. "203.0.113.5:443"
        s = s.split(":", 1)[0]

    try:
        return str(ipaddress.ip_address(s))
    except ValueError:
        return None


def _is_trusted_proxy(ip: Optional[str]) -> bool:
    """Checks if IP falls inside any CIDR or address in TRUSTED_PROXIES."""
    norm = _normalize_ip(ip)
    if not norm:
        return False
    ip_obj = ipaddress.ip_address(norm)
    for entry in TRUSTED_PROXIES:
        try:
            net = ipaddress.ip_network(entry, strict=False)
            if ip_obj in net:
                return True
        except ValueError:
            continue
    return False


def _get_rate_limit_bucket_path(request: Request) -> str:
    """Returns canonical route template path so path parameters cannot bypass buckets."""
    route = request.scope.get("route") if hasattr(request, "scope") else None
    route_path = getattr(route, "path", None)
    return str(route_path or request.url.path)


def extract_client_key(request: Request) -> str:
    """
    Safely extracts client identity for rate limiting:
    1. Authenticated User UUID (from verified Bearer JWT)
    2. Right-most untrusted IP in X-Forwarded-For ONLY IF connecting peer is a trusted proxy
    3. Connecting peer IP directly
    """
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        user_id = get_optional_user_id(authorization=auth_header)
        if user_id:
            return f"user:{user_id}"

    peer_ip = _normalize_ip(request.client.host if request.client else None)

    if peer_ip and _is_trusted_proxy(peer_ip):
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            hops = [h for h in (_normalize_ip(part) for part in forwarded.split(",")) if h]
            for hop in reversed(hops):
                if not _is_trusted_proxy(hop):
                    return f"ip:{hop}"
            if hops:
                return f"ip:{hops[0]}"

    if peer_ip:
        return f"ip:{peer_ip}"

    return "ip:unknown"


class BaseRateLimiter(ABC):
    """Abstract Rate Limiter Interface."""

    @abstractmethod
    def check_rate_limit(self, request: Request, max_requests: int, window_seconds: int = 60) -> Tuple[bool, int]:
        pass


class InMemoryRateLimiter(BaseRateLimiter):
    """Thread-safe in-memory sliding window rate limiter with auto-eviction and lock protection."""

    def __init__(self):
        self._requests: Dict[str, List[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def check_rate_limit(
        self,
        request: Request,
        max_requests: int,
        window_seconds: int = 60,
        client_key: Optional[str] = None,
        bucket_path: Optional[str] = None,
    ) -> Tuple[bool, int]:
        now = time.time()
        resolved_key = client_key or extract_client_key(request)
        resolved_path = bucket_path or _get_rate_limit_bucket_path(request)
        key = f"{resolved_key}:{resolved_path}"
        window_start = now - window_seconds

        with self._lock:
            timestamps = [ts for ts in self._requests.get(key, []) if ts > window_start]

            if not timestamps:
                self._requests.pop(key, None)
            else:
                self._requests[key] = timestamps

            if len(timestamps) >= max_requests:
                oldest_ts = timestamps[0]
                retry_after = max(1, int(oldest_ts + window_seconds - now))
                return False, retry_after

            if key not in self._requests:
                self._requests[key] = []
            self._requests[key].append(now)

            return True, 0


class RedisRateLimiter(BaseRateLimiter):
    """
    Atomic distributed Redis sliding window rate limiter using Lua + sorted sets.
    Falls back gracefully to in-memory limiter on Redis connectivity disruptions.
    """

    def __init__(self):
        self._fallback_limiter = InMemoryRateLimiter()
        self._lua_script = None
        self._lua_client_id = None

    def _get_script(self, r):
        if self._lua_script is None or self._lua_client_id != id(r):
            self._lua_script = r.register_script(_LUA_RATE_LIMIT)
            self._lua_client_id = id(r)
        return self._lua_script

    def check_rate_limit(
        self,
        request: Request,
        max_requests: int,
        window_seconds: int = 60,
        client_key: Optional[str] = None,
        bucket_path: Optional[str] = None,
    ) -> Tuple[bool, int]:
        resolved_key = client_key or extract_client_key(request)
        resolved_path = bucket_path or _get_rate_limit_bucket_path(request)
        try:
            r = get_redis_client()
            if not r:
                return self._fallback_limiter.check_rate_limit(
                    request, max_requests, window_seconds, client_key=resolved_key, bucket_path=resolved_path
                )

            now = time.time()
            key = f"rate:{resolved_key}:{resolved_path}"
            window_start = now - window_seconds
            member = f"{now}:{uuid.uuid4().hex[:8]}"

            script = self._get_script(r)
            result = script(keys=[key], args=[now, window_start, max_requests, window_seconds, member])
            allowed = bool(int(result[0]))
            retry_after = int(result[1])
            return allowed, retry_after
        except Exception as err:
            logger.warning(f"Redis rate limiter error ({type(err).__name__}) — falling back to memory limiter.")
            return self._fallback_limiter.check_rate_limit(
                request, max_requests, window_seconds, client_key=resolved_key, bucket_path=resolved_path
            )


# Factory instance
rate_limiter: BaseRateLimiter = RedisRateLimiter()


def enforce_rate_limit(max_requests: int, window_seconds: int = 60):
    """FastAPI dependency for enforcing rate limits on specific routes without blocking the event loop."""
    async def dependency(request: Request):
        import asyncio

        def _check_sync() -> Tuple[bool, int, str, str]:
            client_key = extract_client_key(request)
            bucket_path = _get_rate_limit_bucket_path(request)
            allowed, retry_after = rate_limiter.check_rate_limit(
                request=request,
                max_requests=max_requests,
                window_seconds=window_seconds,
                client_key=client_key,
                bucket_path=bucket_path,
            )
            return allowed, retry_after, client_key, bucket_path

        allowed, retry_after, client_key, bucket_path = await asyncio.to_thread(_check_sync)
        if not allowed:
            logger.warning(
                f"Rate limit exceeded on '{bucket_path}' by '{client_key}'. Retry after {retry_after}s."
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "success": False,
                    "message": f"Too many requests. Please wait {retry_after} seconds before trying again.",
                    "retry_after": retry_after
                },
                headers={"Retry-After": str(retry_after)}
            )
    return dependency
