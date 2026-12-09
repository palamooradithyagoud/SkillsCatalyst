"""
Regression tests for P1 Wave 1 security & product integrity fixes:
- P1-08: Pricing copy alignment (₹149 / ₹400), Resume Builder & Job Optimizer BOLA ownership checks,
         and Scholarships free-tier offset/detail bypass prevention.
- P1-01: Strict CORS allowlist (no wildcard preview subdomain regex, localhost gated to non-prod),
         Next.js CSP & clickjacking security headers, and strict Supabase JWT 'authenticated' audience / non-'anon' role check.
- P1-03: Anti-spoof right-to-left X-Forwarded-For IP parsing with full RFC1918/CGNAT CIDR matching,
         route-template bucket normalization, atomic Lua sliding-window Redis limiter,
         and rate-limit coverage on payment, auth, and profile coding endpoints.
"""

from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import jwt
import pytest
from fastapi import HTTPException
from starlette.requests import Request

from backend.main import app
from backend.models.subscription import AccessLevel, EntitlementDetailDTO, FeatureKey
from backend.routers.auth import router as auth_router
from backend.routers.payments import router as payments_router
from backend.routers.profile import router as profile_router
from backend.routers.resume import (
    CreateBuilderDocRequest,
    CreateOptSessionRequest,
    UpdateBuilderDocRequest,
    create_builder_document_endpoint,
    create_optimization_session_endpoint,
    update_builder_document_endpoint,
)
from backend.routers.scholarships import get_scholarship_detail, list_student_scholarships
from backend.services.auth_service import verify_jwt_token
from backend.services.rate_limiter import (
    _LUA_RATE_LIMIT,
    RedisRateLimiter,
    _get_rate_limit_bucket_path,
    _is_trusted_proxy,
    _normalize_ip,
    enforce_rate_limit,
    extract_client_key,
)


REPO_ROOT = Path(__file__).resolve().parents[2]


def _make_request(
    *,
    path: str = "/api/test",
    client_ip: str = "203.0.113.10",
    headers: dict[str, str] | None = None,
    route_path: str | None = None,
) -> Request:
    raw_headers = [
        (k.lower().encode("latin-1"), v.encode("latin-1"))
        for k, v in (headers or {}).items()
    ]
    scope = {
        "type": "http",
        "method": "GET",
        "path": path,
        "headers": raw_headers,
        "client": (client_ip, 12345),
    }
    if route_path is not None:
        scope["route"] = SimpleNamespace(path=route_path)
    return Request(scope)


def _route_has_rate_limit(router, path: str, method: str) -> bool:
    expected_qualname = enforce_rate_limit(max_requests=10).__qualname__
    for route in router.routes:
        if getattr(route, "path", None) == path and method in getattr(route, "methods", set()):
            deps = getattr(getattr(route, "dependant", None), "dependencies", [])
            for dep in deps:
                call = getattr(dep, "call", None)
                if call is not None and getattr(call, "__qualname__", None) == expected_qualname:
                    return True
    return False


# ── P1-08 Tests: Pricing Copy, Scholarships Bypass & Resume Builder BOLA ──────


def test_p1_08_pricing_pages_reflect_canonical_149_and_400():
    pricing_page = (REPO_ROOT / "frontend" / "app" / "pricing" / "page.tsx").read_text(encoding="utf-8")
    pricing_section = (
        REPO_ROOT / "frontend" / "components" / "pricing" / "SkillsCatalystPricingSection.tsx"
    ).read_text(encoding="utf-8")

    assert "₹149" in pricing_page
    assert "₹99" not in pricing_page
    assert "₹299" not in pricing_page

    assert "price: 149" in pricing_section
    assert "price: 400" in pricing_section
    assert "originalPrice: 499" in pricing_section
    assert "originalPrice: 1497" in pricing_section
    assert "fetchSubscriptionPlans" in pricing_section
    assert "price: 99," not in pricing_section
    assert "price: 250," not in pricing_section
    assert "price: 299," not in pricing_section
    assert "price: 897," not in pricing_section


def test_p1_08_scholarships_list_blocks_offset_pagination_bypass():
    free_entitlement = EntitlementDetailDTO(
        access=AccessLevel.LIMITED,
        limit=3,
    )

    with patch("backend.routers.scholarships.get_student_scholarships") as mock_list:
        mock_list.return_value = ([{"id": "sch-1"}], 25)
        res_past_limit = list_student_scholarships(
            search=None, limit=50, offset=3, entitlement=free_entitlement
        )
        assert res_past_limit == {"total": 25, "scholarships": []}
        mock_list.assert_called_once_with(search=None, limit=1, offset=0)

    with patch("backend.routers.scholarships.get_student_scholarships") as mock_list:
        mock_list.return_value = ([{"id": "sch-2"}, {"id": "sch-3"}], 25)
        res_partial = list_student_scholarships(
            search=None, limit=50, offset=1, entitlement=free_entitlement
        )
        assert res_partial["total"] == 25
        assert len(res_partial["scholarships"]) == 2
        mock_list.assert_called_once_with(search=None, limit=2, offset=1)

    pro_entitlement = EntitlementDetailDTO(
        access=AccessLevel.FULL,
        limit=None,
    )
    with patch("backend.routers.scholarships.get_student_scholarships") as mock_list:
        mock_list.return_value = ([{"id": "sch-15"}], 25)
        res_pro = list_student_scholarships(
            search="stem", limit=10, offset=10, entitlement=pro_entitlement
        )
        assert res_pro["total"] == 25
        mock_list.assert_called_once_with(search="stem", limit=10, offset=10)


def test_p1_08_scholarship_detail_enforces_top_limit_for_free_users():
    free_entitlement = EntitlementDetailDTO(
        access=AccessLevel.LIMITED,
        limit=3,
    )
    top_3 = [{"id": "sch-1"}, {"id": "sch-2"}, {"id": "sch-3"}]

    with (
        patch("backend.routers.scholarships.get_student_scholarship_by_id") as mock_get,
        patch("backend.routers.scholarships.get_student_scholarships") as mock_top,
    ):
        mock_get.return_value = {"id": "sch-2", "title": "Allowed Scholarship"}
        mock_top.return_value = (top_3, 12)

        allowed = get_scholarship_detail("sch-2", entitlement=free_entitlement)
        assert allowed["id"] == "sch-2"

    with (
        patch("backend.routers.scholarships.get_student_scholarship_by_id") as mock_get,
        patch("backend.routers.scholarships.get_student_scholarships") as mock_top,
    ):
        mock_get.return_value = {"id": "sch-9", "title": "Locked Scholarship"}
        mock_top.return_value = (top_3, 12)

        with pytest.raises(HTTPException) as exc:
            get_scholarship_detail("sch-9", entitlement=free_entitlement)
        assert exc.value.status_code == 403
        assert exc.value.detail["code"] == "LIMIT_REACHED"
        assert exc.value.detail["feature"] == FeatureKey.SCHOLARSHIPS.value

    zero_entitlement = EntitlementDetailDTO(
        access=AccessLevel.LIMITED,
        limit=0,
    )
    with patch("backend.routers.scholarships.get_student_scholarship_by_id") as mock_get:
        mock_get.return_value = {"id": "sch-1", "title": "Any Scholarship"}
        with pytest.raises(HTTPException) as exc:
            get_scholarship_detail("sch-1", entitlement=zero_entitlement)
        assert exc.value.status_code == 403
        assert exc.value.detail["code"] == "LIMIT_REACHED"


def test_p1_08_resume_builder_and_optimizer_reject_cross_user_bola():
    victim_series_id = "series-owned-by-victim"
    victim_doc_id = "doc-owned-by-victim"
    attacker_user_id = "user-attacker-123"

    with (
        patch("backend.routers.resume.get_resume_series_detail", return_value=None) as mock_series,
        patch("backend.routers.resume.create_builder_document") as mock_create,
    ):
        req = CreateBuilderDocRequest(title="Attacker Resume", resume_series_id=victim_series_id)
        with pytest.raises(HTTPException) as exc:
            create_builder_document_endpoint(payload=req, current_user_id=attacker_user_id)
        assert exc.value.status_code == 404
        mock_series.assert_called_once_with(user_id=attacker_user_id, series_id=victim_series_id)
        mock_create.assert_not_called()

    with (
        patch("backend.routers.resume.get_resume_series_detail", return_value=None) as mock_series,
        patch("backend.routers.resume.update_builder_document") as mock_update,
    ):
        req = UpdateBuilderDocRequest(resume_series_id=victim_series_id)
        with pytest.raises(HTTPException) as exc:
            update_builder_document_endpoint(
                document_id="doc-attacker-1",
                payload=req,
                current_user_id=attacker_user_id,
            )
        assert exc.value.status_code == 404
        mock_series.assert_called_once_with(user_id=attacker_user_id, series_id=victim_series_id)
        mock_update.assert_not_called()

    with (
        patch("backend.routers.resume.get_builder_document", return_value=None) as mock_get_doc,
        patch("backend.routers.resume.create_job_optimization_session") as mock_opt,
    ):
        req = CreateOptSessionRequest(
            job_description="Backend Engineer role",
            document_id=victim_doc_id,
        )
        with pytest.raises(HTTPException) as exc:
            create_optimization_session_endpoint(payload=req, current_user_id=attacker_user_id)
        assert exc.value.status_code == 404
        mock_get_doc.assert_called_once_with(document_id=victim_doc_id, user_id=attacker_user_id)
        mock_opt.assert_not_called()

    # Happy path with verified ownership passes through cleanly
    with (
        patch("backend.routers.resume.get_builder_document", return_value={"id": "doc-owned"}),
        patch(
            "backend.routers.resume.create_job_optimization_session",
            return_value={"id": "opt-session-1"},
        ) as mock_opt,
    ):
        req = CreateOptSessionRequest(
            job_description="Backend Engineer role",
            document_id="doc-owned",
        )
        res = create_optimization_session_endpoint(payload=req, current_user_id=attacker_user_id)
        assert res["data"]["id"] == "opt-session-1"
        mock_opt.assert_called_once()


# ── P1-01 Tests: Strict CORS, Next.js CSP & JWT Audience Verification ─────────


def test_p1_01_cors_disallows_wildcard_vercel_subdomains_and_gates_localhost():
    cors_middlewares = [m for m in app.user_middleware if m.cls.__name__ == "CORSMiddleware"]
    assert len(cors_middlewares) == 1
    cors_kwargs = cors_middlewares[0].kwargs

    assert cors_kwargs.get("allow_origin_regex") is None
    allowed_origins = cors_kwargs.get("allow_origins", [])
    assert "https://www.skillscatalyst.in" in allowed_origins
    assert "https://skillscatalyst.in" in allowed_origins
    assert "https://skills-catalyst.vercel.app" in allowed_origins
    assert "https://skills-catalyst-attacker.vercel.app" not in allowed_origins

    main_src = (REPO_ROOT / "backend" / "main.py").read_text(encoding="utf-8")
    assert "allow_origin_regex" not in main_src
    assert 'if ENVIRONMENT.lower() not in ("production", "prod"):' in main_src


def test_p1_01_next_config_defines_csp_and_clickjacking_headers():
    next_cfg = (REPO_ROOT / "frontend" / "next.config.ts").read_text(encoding="utf-8")
    assert "async headers()" in next_cfg
    assert "Content-Security-Policy" in next_cfg
    assert "frame-ancestors 'none'" in next_cfg
    assert "object-src 'none'" in next_cfg
    assert "X-Frame-Options" in next_cfg
    assert "DENY" in next_cfg
    assert "X-Content-Type-Options" in next_cfg
    assert "nosniff" in next_cfg
    assert "Referrer-Policy" in next_cfg
    # Unsafe-eval must only be present in non-production
    assert 'NODE_ENV === "production"' in next_cfg
    assert "unsafe-eval" in next_cfg


def test_p1_01_jwt_verification_rejects_anon_tokens_and_accepts_authenticated(monkeypatch):
    test_secret = "unit-test-super-secret-jwt-signing-key-32-bytes"
    monkeypatch.setattr("backend.services.auth_service.SUPABASE_JWT_SECRET", test_secret)
    monkeypatch.setattr("backend.services.auth_service.SUPABASE_URL", "")

    anon_aud_token = jwt.encode(
        {"sub": "anon-user", "aud": "anon", "exp": 4102444800},
        test_secret,
        algorithm="HS256",
    )
    with pytest.raises(HTTPException) as exc:
        verify_jwt_token(anon_aud_token)
    assert exc.value.status_code == 401
    assert "audience" in str(exc.value.detail).lower()

    anon_aud_list_token = jwt.encode(
        {"sub": "anon-user", "aud": ["anon", "public"], "exp": 4102444800},
        test_secret,
        algorithm="HS256",
    )
    with pytest.raises(HTTPException) as exc:
        verify_jwt_token(anon_aud_list_token)
    assert exc.value.status_code == 401

    anon_role_token = jwt.encode(
        {"sub": "anon-user", "aud": "authenticated", "role": "anon", "exp": 4102444800},
        test_secret,
        algorithm="HS256",
    )
    with pytest.raises(HTTPException) as exc:
        verify_jwt_token(anon_role_token)
    assert exc.value.status_code == 401
    assert "anonymous" in str(exc.value.detail).lower()

    valid_token = jwt.encode(
        {
            "sub": "11111111-1111-4111-8111-111111111111",
            "aud": "authenticated",
            "role": "authenticated",
            "email": "student@example.com",
            "exp": 4102444800,
        },
        test_secret,
        algorithm="HS256",
    )
    decoded = verify_jwt_token(valid_token)
    assert decoded["sub"] == "11111111-1111-4111-8111-111111111111"
    assert decoded["aud"] == "authenticated"


# ── P1-03 Tests: Anti-Spoof Rate Limiter & Endpoint Protection ────────────────


def test_p1_03_ip_normalization_and_trusted_proxy_cidrs():
    assert _normalize_ip("203.0.113.5:54321") == "203.0.113.5"
    assert _normalize_ip("[2001:db8::1]:8443") == "2001:db8::1"
    assert _normalize_ip(" 172.21.0.5 ") == "172.21.0.5"
    assert _normalize_ip("not-an-ip") is None
    assert _normalize_ip("") is None

    # RFC1918 + CGNAT + loopback covered accurately
    for trusted in ("127.0.0.1", "10.0.0.5", "172.16.0.1", "172.21.0.5", "172.29.255.254", "172.31.0.1", "192.168.1.1", "100.64.0.1"):
        assert _is_trusted_proxy(trusted) is True

    # Boundaries just outside 172.16.0.0/12 and public IPs must NOT be trusted
    for untrusted in ("172.15.255.254", "172.32.0.1", "203.0.113.9", "8.8.8.8", "invalid"):
        assert _is_trusted_proxy(untrusted) is False


def test_p1_03_extract_client_key_resists_xff_spoofing():
    # Spoofed leftmost XFF via trusted proxy: must select rightmost untrusted hop
    req_spoofed = _make_request(
        client_ip="172.21.0.5",
        headers={"X-Forwarded-For": "1.2.3.4, 203.0.113.77"},
    )
    assert extract_client_key(req_spoofed) == "ip:203.0.113.77"

    # Two trusted proxies in chain -> skips right-to-left over 100.64.0.1 and stops at 198.51.100.2
    req_chain = _make_request(
        client_ip="10.0.0.2",
        headers={"X-Forwarded-For": "9.9.9.9, 198.51.100.2, 100.64.0.1"},
    )
    assert extract_client_key(req_chain) == "ip:198.51.100.2"

    # Untrusted direct client sending spoofed XFF: header must be ignored completely
    req_direct = _make_request(
        client_ip="203.0.113.8:51111",
        headers={"X-Forwarded-For": "127.0.0.1, 1.1.1.1"},
    )
    assert extract_client_key(req_direct) == "ip:203.0.113.8"

    # Spoofed non-IP garbage in XFF falls back safely to normalized peer IP
    req_garbage = _make_request(
        client_ip="172.21.0.5",
        headers={"X-Forwarded-For": "evil-payload"},
    )
    assert extract_client_key(req_garbage) == "ip:172.21.0.5"


def test_p1_03_bucket_path_normalization_and_atomic_lua_redis_limiter():
    req = _make_request(
        path="/api/payments/status/ORD-99999",
        route_path="/api/payments/status/{merchant_order_id}",
    )
    assert _get_rate_limit_bucket_path(req) == "/api/payments/status/{merchant_order_id}"

    limiter = RedisRateLimiter()
    mock_redis = MagicMock()
    mock_script = MagicMock(side_effect=[[1, 0], [0, 17]])
    mock_redis.register_script.return_value = mock_script

    with patch("backend.services.rate_limiter.get_redis_client", return_value=mock_redis):
        allowed1, retry1 = limiter.check_rate_limit(
            req,
            max_requests=15,
            window_seconds=60,
            client_key="ip:203.0.113.5",
            bucket_path="/api/payments/status/{merchant_order_id}",
        )
        allowed2, retry2 = limiter.check_rate_limit(
            req,
            max_requests=15,
            window_seconds=60,
            client_key="ip:203.0.113.5",
            bucket_path="/api/payments/status/{merchant_order_id}",
        )

    assert (allowed1, retry1) == (True, 0)
    assert (allowed2, retry2) == (False, 17)
    mock_redis.register_script.assert_called_once_with(_LUA_RATE_LIMIT)
    assert mock_script.call_count == 2

    first_kwargs = mock_script.call_args_list[0].kwargs
    second_kwargs = mock_script.call_args_list[1].kwargs
    assert first_kwargs["keys"] == ["rate:ip:203.0.113.5:/api/payments/status/{merchant_order_id}"]
    # args=[now, window_start, max_requests, window_seconds, member] -> unique member IDs
    assert first_kwargs["args"][2] == 15
    assert first_kwargs["args"][3] == 60
    assert first_kwargs["args"][4] != second_kwargs["args"][4]


def test_p1_03_critical_payment_auth_and_profile_endpoints_have_rate_limits():
    assert _route_has_rate_limit(payments_router, "/api/payments/create-order", "POST")
    assert _route_has_rate_limit(payments_router, "/api/payments/validate-coupon", "POST")
    assert _route_has_rate_limit(payments_router, "/api/payments/status/{merchant_order_id}", "GET")
    assert _route_has_rate_limit(payments_router, "/api/payments/history", "GET")
    assert _route_has_rate_limit(payments_router, "/api/payments/receipt/{merchant_order_id}", "GET")

    assert _route_has_rate_limit(auth_router, "/api/auth/welcome-email", "POST")
    assert _route_has_rate_limit(auth_router, "/api/auth/me", "GET")

    assert _route_has_rate_limit(profile_router, "/api/profile/coding", "POST")
