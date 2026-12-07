import time
import re
import logging
import threading
from collections import defaultdict, deque
from typing import Dict, Any, Optional

logger = logging.getLogger("skillscatalyst.observability")

# Thread-safe O(1) rolling metric stores & counters
_metrics_lock = threading.Lock()
_request_latencies = deque(maxlen=1000)  # rolling last 1000 request latencies in ms
_ai_latencies = deque(maxlen=500)        # rolling last 500 AI invocation latencies in ms
_db_latencies = deque(maxlen=1000)       # rolling last 1000 database query latencies in ms
_counters: Dict[str, int] = defaultdict(int)
_db_counters: Dict[str, int] = defaultdict(int)
_search_sources: Dict[str, int] = defaultdict(int)
_start_timestamp = time.time()

# Sensitive patterns to redact
_SENSITIVE_REGEX = re.compile(
    r"(Bearer\s+[\w\.\-]+|rediss?://[^:]+:[^@]+@|password=[\w\.\-]+|api_key=[\w\.\-]+|secret=[\w\.\-]+|"
    r"gsk_[A-Za-z0-9_\-]{8,}|re_[A-Za-z0-9_\-]{8,}|eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]*)",
    re.IGNORECASE,
)
_EMAIL_REGEX = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")


def redact_sensitive_str(text: str) -> str:
    """Scrub tokens, API keys, passwords, emails, and connection strings from log outputs."""
    if not text:
        return ""
    scrubbed = _SENSITIVE_REGEX.sub("[REDACTED]", str(text))
    scrubbed = _EMAIL_REGEX.sub("[REDACTED_EMAIL]", scrubbed)
    return scrubbed


class SensitiveDataFilter(logging.Filter):
    """Logging filter that scrubs credentials, tokens, and email PII before emitting log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            rendered = record.getMessage()
            scrubbed = redact_sensitive_str(rendered)
            if scrubbed != rendered:
                record.msg = scrubbed
                record.args = ()
        except Exception:
            pass
        return True


def install_log_redaction_filter(target_logger: Optional[logging.Logger] = None) -> None:
    """Attaches SensitiveDataFilter idempotently to the root logger and its active handlers."""
    root = target_logger or logging.getLogger()
    if not any(isinstance(f, SensitiveDataFilter) for f in root.filters):
        root.addFilter(SensitiveDataFilter())
    for handler in getattr(root, "handlers", []):
        if not any(isinstance(f, SensitiveDataFilter) for f in handler.filters):
            handler.addFilter(SensitiveDataFilter())


def record_request(method: str, path: str, status_code: int, latency_ms: float):
    """Record an HTTP request telemetry entry in O(1) time under lock."""
    with _metrics_lock:
        _counters["total_requests"] += 1
        if status_code >= 400:
            _counters["error_requests"] += 1
        if status_code == 429:
            _counters["rate_limited_429"] += 1
        _request_latencies.append(latency_ms)


def record_redis_hit():
    """Increment Redis cache hit counter."""
    with _metrics_lock:
        _counters["redis_hits"] += 1


def record_redis_miss():
    """Increment Redis cache miss counter."""
    with _metrics_lock:
        _counters["redis_misses"] += 1


def record_redis_error():
    """Increment Redis error counter."""
    with _metrics_lock:
        _counters["redis_errors"] += 1


def record_youtube_call(success: bool = True):
    """Record YouTube Data API call."""
    with _metrics_lock:
        _counters["youtube_api_calls"] += 1
        if not success:
            _counters["youtube_api_errors"] += 1


def record_ai_call(
    success: bool = True,
    provider: str = "groq",
    model: Optional[str] = None,
    latency_ms: Optional[float] = None,
    error_category: Optional[str] = None,
    timed_out: bool = False,
):
    """
    Record AI invocation telemetry with provider, model, latency, and error categorisation.
    Maintains backwards compatibility with record_ai_call(success=bool).
    """
    clean_model = model.replace("/", "_").replace(":", "_").lower() if model else None
    with _metrics_lock:
        _counters["ai_calls"] += 1
        _counters[f"ai_provider_{provider.lower()}"] += 1

        if clean_model:
            _counters[f"ai_model_{clean_model}"] += 1

        if timed_out:
            _counters["ai_timeouts"] += 1

        if latency_ms is not None and latency_ms >= 0:
            _ai_latencies.append(latency_ms)

        if not success:
            _counters["ai_errors"] += 1
            if error_category:
                _counters[f"ai_err_{error_category.lower()}"] += 1


def record_learning_search(source: str, language: str, cache_hit: bool, latency_ms: float):
    """Record learning search breakdown."""
    with _metrics_lock:
        _counters["learning_searches"] += 1
        _search_sources[f"source_{source.lower()}"] += 1
        _search_sources[f"lang_{language.lower()}"] += 1
        if cache_hit:
            _counters["learning_cache_hits"] += 1
        else:
            _counters["learning_cache_misses"] += 1


def record_db_operation(
    operation: str,
    method: str,
    table: str,
    duration_ms: float,
    success: bool = True,
    status_code: Optional[int] = None,
    row_count: Optional[int] = None,
    error_category: Optional[str] = None,
):
    """
    Record privacy-safe database operation telemetry.
    Never stores request bodies, query parameters, auth tokens, or student data.
    """
    clean_method = (method or "UNKNOWN").upper()
    clean_table = (table or "unknown").lower()

    with _metrics_lock:
        _db_counters["total_operations"] += 1
        _db_counters[f"op_{clean_method.lower()}"] += 1
        _db_counters[f"table_{clean_table}"] += 1

        if duration_ms is not None and duration_ms >= 0:
            _db_latencies.append(duration_ms)

        if not success or (status_code is not None and status_code >= 400):
            _db_counters["error_operations"] += 1
            if status_code:
                _db_counters[f"status_{status_code}"] += 1
            if error_category:
                _db_counters[f"err_{error_category.lower()}"] += 1


def get_system_metrics() -> Dict[str, Any]:
    """Calculate and return system observability metrics from consistent thread-safe snapshots."""
    uptime_sec = round(time.time() - _start_timestamp, 1)

    with _metrics_lock:
        req_snap = list(_request_latencies)
        ai_snap = list(_ai_latencies)
        db_snap = list(_db_latencies)
        counters_snap = dict(_counters)
        db_counters_snap = dict(_db_counters)
        search_snap = dict(_search_sources)

    p50, p95, p99 = 0.0, 0.0, 0.0
    if req_snap:
        sorted_lats = sorted(req_snap)
        n = len(sorted_lats)
        p50 = round(sorted_lats[int(n * 0.50)], 2)
        p95 = round(sorted_lats[min(int(n * 0.95), n - 1)], 2)
        p99 = round(sorted_lats[min(int(n * 0.99), n - 1)], 2)

    ai_p50, ai_p95 = 0.0, 0.0
    if ai_snap:
        sorted_ai_lats = sorted(ai_snap)
        n_ai = len(sorted_ai_lats)
        ai_p50 = round(sorted_ai_lats[int(n_ai * 0.50)], 2)
        ai_p95 = round(sorted_ai_lats[min(int(n_ai * 0.95), n_ai - 1)], 2)

    p50_db, p95_db, p99_db = 0.0, 0.0, 0.0
    if db_snap:
        sorted_db = sorted(db_snap)
        n_db = len(sorted_db)
        p50_db = round(sorted_db[int(n_db * 0.50)], 2)
        p95_db = round(sorted_db[min(int(n_db * 0.95), n_db - 1)], 2)
        p99_db = round(sorted_db[min(int(n_db * 0.99), n_db - 1)], 2)

    total_db_ops = db_counters_snap.get("total_operations", 0)
    db_errors = db_counters_snap.get("error_operations", 0)

    redis_hits = counters_snap.get("redis_hits", 0)
    redis_misses = counters_snap.get("redis_misses", 0)
    total_cache_ops = redis_hits + redis_misses
    hit_rate = round((redis_hits / total_cache_ops) * 100.0, 1) if total_cache_ops > 0 else 0.0

    return {
        "uptime_seconds": uptime_sec,
        "requests": {
            "total": counters_snap.get("total_requests", 0),
            "errors": counters_snap.get("error_requests", 0),
            "rate_limited_429": counters_snap.get("rate_limited_429", 0),
            "latency_ms": {
                "p50": p50,
                "p95": p95,
                "p99": p99,
            }
        },
        "database": {
            "total_operations": total_db_ops,
            "errors": db_errors,
            "latency_ms": {
                "p50": p50_db,
                "p95": p95_db,
                "p99": p99_db,
            },
            "operations_by_method": {
                "get": db_counters_snap.get("op_get", 0),
                "post": db_counters_snap.get("op_post", 0),
                "patch": db_counters_snap.get("op_patch", 0),
                "delete": db_counters_snap.get("op_delete", 0),
            },
        },
        "redis_cache": {
            "hits": redis_hits,
            "misses": redis_misses,
            "errors": counters_snap.get("redis_errors", 0),
            "hit_rate_pct": hit_rate,
        },
        "external_services": {
            "youtube_calls": counters_snap.get("youtube_api_calls", 0),
            "youtube_errors": counters_snap.get("youtube_api_errors", 0),
            "ai_calls": counters_snap.get("ai_calls", 0),
            "ai_errors": counters_snap.get("ai_errors", 0),
        },
        "ai_metrics": {
            "total_calls": counters_snap.get("ai_calls", 0),
            "errors": counters_snap.get("ai_errors", 0),
            "timeouts": counters_snap.get("ai_timeouts", 0),
            "latency_ms": {
                "p50": ai_p50,
                "p95": ai_p95,
            },
            "models": {k.replace("ai_model_", ""): v for k, v in counters_snap.items() if k.startswith("ai_model_")},
            "error_categories": {k.replace("ai_err_", ""): v for k, v in counters_snap.items() if k.startswith("ai_err_")},
        },
        "learning_search_breakdown": search_snap,
    }
