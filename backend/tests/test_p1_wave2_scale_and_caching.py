"""
Regression tests for P1 Wave 2 multi-worker split-brain & high-concurrency scaling fixes:
- P1-04: Redis reconnect recovery (no permanent off-latch), singleflight stampede control,
         distributed locks across reconciliation workers, Redis-first permissions/plan entitlements
         with zero worker-local split-brain leakage, thread-safe O(1) observability deques,
         .dockerignore SQLite exclusions, and production guards on SQLite / _MOCK_* stores.
- P1-05: Shared user role cache (avoiding per-request profiles.role DB queries), student
         permission short-circuit, payment sync cooldown throttling, expanded 150-connection
         Supabase httpx pool with close-on-refresh cleanup, and frontend auth-storm avoidance.
"""

import collections
import concurrent.futures
import threading
import time
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import jwt
import pytest
from fastapi import HTTPException

from backend.models.subscription import FeatureKey, PlanCode
from backend.services import cache_service, observability, supabase_service
from backend.services.auth_service import get_user_role, require_authenticated_user
from backend.services.job_optimizer_service import _allow_mock_store as optimizer_allow_mock
from backend.services.permission_service import (
    _IN_MEMORY_PERMS_CACHE,
    get_cached_permissions,
    invalidate_permission_cache,
    set_cached_permissions,
)
from backend.services.reconciliation_service import ReconciliationService
from backend.services.resume_builder_service import _allow_mock_store as builder_allow_mock
from backend.services.subscription_service import _PLAN_ENTITLEMENTS_CACHE, SubscriptionService
from backend.services.welcome_email_store import _allow_sqlite_fallback


REPO_ROOT = Path(__file__).resolve().parents[2]


# ── P1-04 Tests: Redis Recovery, Singleflight, Split-Brain Caches & Locks ────


def test_p1_04_redis_client_retries_after_cooldown_and_never_latches_permanently(monkeypatch):
    orig_client = cache_service._redis_client
    orig_pool = cache_service._redis_pool
    orig_retry = cache_service._redis_retry_after
    orig_status = cache_service._cached_redis_status
    try:
        cache_service._redis_client = None
        cache_service._redis_pool = None
        cache_service._redis_retry_after = 0.0

        fake_client = MagicMock()
        attempts = {"n": 0}

        class _FakePool:
            @staticmethod
            def from_url(*args, **kwargs):
                attempts["n"] += 1
                if attempts["n"] == 1:
                    raise ConnectionError("transient startup network glitch")
                return "fake-pool"

            def disconnect(self):
                pass

        fake_redis_mod = SimpleNamespace(
            ConnectionPool=_FakePool,
            Redis=lambda connection_pool=None: fake_client,
        )

        monkeypatch.setattr(cache_service, "REDIS_URL", "redis://localhost:6379/0")
        with patch.dict("sys.modules", {"redis": fake_redis_mod}):
            first = cache_service.get_redis_client()
            assert first is None
            assert cache_service._cached_redis_status == "degraded/fallback"
            assert cache_service._redis_retry_after > time.monotonic()

            # Simulate cooldown expiry -> must reconnect cleanly instead of permanent off latch
            cache_service._redis_retry_after = 0.0
            second = cache_service.get_redis_client()
            assert second is fake_client
            assert cache_service._cached_redis_status == "connected"
            fake_client.ping.assert_called_once()
    finally:
        cache_service._redis_client = orig_client
        cache_service._redis_pool = orig_pool
        cache_service._redis_retry_after = orig_retry
        cache_service._cached_redis_status = orig_status


def test_p1_04_singleflight_coalesces_concurrent_loaders():
    calls = {"count": 0}
    counter_lock = threading.Lock()
    barrier = threading.Barrier(12)

    def _loader():
        with counter_lock:
            calls["count"] += 1
        time.sleep(0.05)
        return {"loaded": True, "seq": calls["count"]}

    def _worker():
        barrier.wait(timeout=5)
        return cache_service.run_singleflight("test:wave2:sf", _loader)

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(lambda _: _worker(), range(12)))

    assert calls["count"] == 1
    assert all(r == {"loaded": True, "seq": 1} for r in results)


def test_p1_04_distributed_lock_and_reconciliation_batch_conflict():
    mock_redis = MagicMock()
    mock_redis.set.side_effect = [True, False]
    mock_redis.eval.return_value = 1

    with patch("backend.services.cache_service.get_redis_client", return_value=mock_redis):
        token1 = cache_service.acquire_distributed_lock("lock:payment_reconciliation_batch", ttl_seconds=60)
        token2 = cache_service.acquire_distributed_lock("lock:payment_reconciliation_batch", ttl_seconds=60)
        assert isinstance(token1, str) and len(token1) > 0
        assert token2 is None
        assert cache_service.release_distributed_lock("lock:payment_reconciliation_batch", token1) is True
        mock_redis.eval.assert_called_once()

    # Cross-worker lock contention inside ReconciliationService returns HTTP 409
    with patch("backend.services.reconciliation_service.acquire_distributed_lock", return_value=None):
        with pytest.raises(HTTPException) as exc:
            ReconciliationService.run_reconciliation_batch(admin_user_id="owner-1")
        assert exc.value.status_code == 409


def test_p1_04_permission_cache_prevents_worker_local_split_brain():
    test_uid = "22222222-2222-4222-8222-222222222222"
    store: dict[str, str] = {}

    class _FakeRedis:
        def get(self, key):
            return store.get(key)

        def setex(self, key, ttl, val):
            store[key] = val

        def delete(self, key):
            store.pop(key, None)

    fake_r = _FakeRedis()
    _IN_MEMORY_PERMS_CACHE[test_uid] = {"perms": ["scholarships.delete"], "expires_at": 9999999999.0}

    try:
        with patch("backend.services.permission_service.get_redis_client", return_value=fake_r):
            # When Redis is connected and returns cache miss (revoked on sibling worker),
            # must NOT leak stale _IN_MEMORY_PERMS_CACHE entry!
            assert get_cached_permissions(test_uid) is None

            set_cached_permissions(test_uid, ["scholarships.read"])
            assert f"sc:admin:perms:{test_uid}" in store
            # Must not duplicate into worker-local memory when Redis succeeded
            assert test_uid not in _IN_MEMORY_PERMS_CACHE
            assert get_cached_permissions(test_uid) == ["scholarships.read"]

            invalidate_permission_cache(test_uid)
            assert get_cached_permissions(test_uid) is None
    finally:
        _IN_MEMORY_PERMS_CACHE.pop(test_uid, None)


def test_p1_04_plan_entitlements_uses_shared_redis_across_workers():
    uid = "33333333-3333-4333-8333-333333333333"
    redis_store: dict[str, str] = {}

    class _FakeRedis:
        def get(self, key):
            return redis_store.get(key)

        def set(self, key, val, ex=None):
            redis_store[key] = val

        def delete(self, *keys):
            for k in keys:
                redis_store.pop(k, None)

        def scan(self, cursor=0, match=None, count=100):
            return (0, [k for k in redis_store if k.startswith("plan:entitlements:v1:")])

    fake_r = _FakeRedis()
    _PLAN_ENTITLEMENTS_CACHE.clear()

    with (
        patch.object(cache_service, "get_redis_client", return_value=fake_r),
        patch.object(SubscriptionService, "get_effective_plan", return_value=(PlanCode.PREMIUM_MONTHLY, True)),
        patch("backend.services.subscription_service.get_supabase", return_value=None),
        patch("backend.services.subscription_service.get_redis_client", return_value=fake_r),
    ):
        ents = SubscriptionService.get_user_entitlements(uid)
        assert FeatureKey.SCHOLARSHIPS.value in ents
        assert f"plan:entitlements:v1:{PlanCode.PREMIUM_MONTHLY.value}" in redis_store

        SubscriptionService.invalidate_plan_entitlements_cache(PlanCode.PREMIUM_MONTHLY.value)
        assert f"plan:entitlements:v1:{PlanCode.PREMIUM_MONTHLY.value}" not in redis_store

    # Verify resolve_effective_subscription coalesces concurrent DB calls and applies sync cooldown
    sub_kv: dict[str, str] = {}

    class _FakeSubRedis:
        def get(self, key):
            return sub_kv.get(key)

        def set(self, key, val, ex=None):
            sub_kv[key] = val

    fake_sub_r = _FakeSubRedis()
    sync_calls = {"n": 0}

    def _fake_sync(_uid):
        sync_calls["n"] += 1
        return False

    with (
        patch.object(cache_service, "get_redis_client", return_value=fake_sub_r),
        patch.object(SubscriptionService, "get_user_subscription_record", return_value=None),
        patch("backend.services.payment_service.PaymentService.sync_pending_user_payments", side_effect=_fake_sync),
    ):
        r1 = SubscriptionService.resolve_effective_subscription(uid)
        # Clear only subscription cache while preserving sync cooldown -> second call must not hit PhonePe sync again
        sub_kv.pop(cache_service.make_subscription_cache_key(uid), None)
        r2 = SubscriptionService.resolve_effective_subscription(uid)
        assert r1["plan"] == PlanCode.FREE
        assert r2["plan"] == PlanCode.FREE
        assert sync_calls["n"] == 1


def test_p1_04_observability_thread_safe_deques_and_prod_mock_sqlite_guards(monkeypatch):
    assert isinstance(observability._request_latencies, collections.deque)
    assert observability._request_latencies.maxlen == 1000
    assert isinstance(observability._ai_latencies, collections.deque)
    assert observability._ai_latencies.maxlen == 500
    assert isinstance(observability._db_latencies, collections.deque)
    assert observability._db_latencies.maxlen == 1000

    def _emit(_i):
        observability.record_request("GET", "/api/health", 200, 12.5)
        observability.record_db_operation("GET:profiles", "GET", "profiles", 4.2)
        observability.get_system_metrics()

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(_emit, range(32)))

    dockerignore = (REPO_ROOT / ".dockerignore").read_text(encoding="utf-8")
    assert "*.db" in dockerignore
    assert "*.sqlite" in dockerignore
    assert "*.sqlite3" in dockerignore
    assert "data/welcome_email_events.db*" in dockerignore

    monkeypatch.delenv("PYTEST_CURRENT_TEST", raising=False)
    monkeypatch.setenv("USE_LOCAL_WELCOME_STORE_ONLY", "false")
    monkeypatch.setenv("ENVIRONMENT", "production")
    assert _allow_sqlite_fallback() is False
    assert builder_allow_mock() is False
    assert optimizer_allow_mock() is False


# ── P1-05 Tests: Auth Storm, Role Cache, Pool Expansion & Refresh Cleanup ────


def test_p1_05_supabase_pool_expanded_and_force_refresh_closes_old_client(monkeypatch):
    assert supabase_service.SUPABASE_MAX_CONNECTIONS >= 150
    assert supabase_service.SUPABASE_MAX_KEEPALIVE >= 50

    orig_client = supabase_service.supabase_client
    orig_httpx = supabase_service._httpx_client
    try:
        old_httpx = MagicMock()
        new_httpx = MagicMock()
        new_client = MagicMock()

        supabase_service.supabase_client = MagicMock()
        supabase_service._httpx_client = old_httpx

        monkeypatch.setattr(supabase_service, "SUPABASE_URL", "https://example.supabase.co")
        monkeypatch.setattr(supabase_service, "SUPABASE_SERVICE_KEY", "service-key")
        with patch.object(
            supabase_service, "_create_robust_client", return_value=(new_client, new_httpx)
        ):
            refreshed = supabase_service.get_supabase(force_refresh=True)
            assert refreshed is new_client
            old_httpx.close.assert_called_once()
    finally:
        supabase_service.supabase_client = orig_client
        supabase_service._httpx_client = orig_httpx


def test_p1_05_user_role_uses_jwt_app_metadata_or_redis_cache_and_skips_student_perms(monkeypatch):
    student_uid = "44444444-4444-4444-8444-444444444444"
    redis_kv: dict[str, str] = {}

    class _FakeRedis:
        def get(self, key):
            return redis_kv.get(key)

        def set(self, key, val, ex=None):
            redis_kv[key] = val

        def delete(self, key):
            redis_kv.pop(key, None)

    fake_r = _FakeRedis()

    # 1. JWT with explicit app_metadata.role resolves immediately with ZERO profiles query
    with patch("backend.services.auth_service.get_supabase") as mock_sb:
        role = get_user_role(student_uid, {"sub": student_uid, "app_metadata": {"role": "admin"}})
        assert role == "admin"
        mock_sb.assert_not_called()

    # 2. Student without app_metadata.role caches resolved role in Redis -> 1 DB hit total across 2 calls
    mock_sb_instance = MagicMock()
    mock_sb_instance.from_.return_value.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(
        data=[{"role": "student"}]
    )

    with (
        patch("backend.services.cache_service.get_redis_client", return_value=fake_r),
        patch("backend.services.auth_service.get_supabase", return_value=mock_sb_instance),
    ):
        r1 = get_user_role(student_uid, {"sub": student_uid, "app_metadata": {}})
        r2 = get_user_role(student_uid, {"sub": student_uid, "app_metadata": {}})
        assert r1 == "student" and r2 == "student"
        assert mock_sb_instance.from_.call_count == 1

    # 3. Spoofed owner in app_metadata for non-owner UUID is strictly downgraded
    assert get_user_role(student_uid, {"sub": student_uid, "app_metadata": {"role": "owner"}}) == "student"

    # 4. Authenticated student request must skip get_user_permissions DB/cache lookup
    test_secret = "unit-test-super-secret-jwt-signing-key-32-bytes"
    monkeypatch.setattr("backend.services.auth_service.SUPABASE_JWT_SECRET", test_secret)
    monkeypatch.setattr("backend.services.auth_service.SUPABASE_URL", "")
    token = jwt.encode(
        {
            "sub": student_uid,
            "aud": "authenticated",
            "role": "authenticated",
            "app_metadata": {"role": "student"},
            "email": "student@example.com",
            "exp": 4102444800,
        },
        test_secret,
        algorithm="HS256",
    )
    with patch("backend.services.permission_service.get_user_permissions") as mock_perms:
        user = require_authenticated_user(authorization=f"Bearer {token}")
        assert user["role"] == "student"
        assert user["permissions"] == []
        mock_perms.assert_not_called()


def test_p1_05_frontend_auth_avoids_per_mount_getuser_and_duplicate_streak_sync():
    auth_src = (REPO_ROOT / "frontend" / "lib" / "auth.tsx").read_text(encoding="utf-8")
    profile_src = (REPO_ROOT / "frontend" / "lib" / "api" / "profile.ts").read_text(encoding="utf-8")

    # Fast path skips remote getUser() when local session exists and is fresh outside /admin
    assert "hasLocalSession && !isAdminPath && !isTokenNearExpiry" in auth_src
    assert "!hasLocalSession && !hasAuthCookie" in auth_src
    assert "_profileSyncedToday" in auth_src
    # Existing stability contract preserved
    assert "supabase.auth.getSession()" in auth_src
    assert "isExplicitAuthRejection" in auth_src

    # Daily login streak short-circuits locally when already synced today
    assert "if (lastLoginDate === todayStr && currentStreak > 0)" in profile_src
