"""
Regression tests for:
- P0-04: AI bill / free-tier quota protections, guest HMAC anti-spoof, /resume/extract auth, refund on AI fallback
- P0-05: Payment create_order fail-closed persistence, webhook coupon exhaustion & pending->failed guard,
         PhonePe IS_PRODUCTION guards, CouponService optimistic lock & DB failure rollback, valid UUID analysis_id,
         and 20261208 migration invariants
- P0-06: ReportLab XML escaping, SVG logo upload blocking, support email HTML escaping & CRLF header stripping
- P0-07: Sync route conversion on tasks/moods/practice/notifications/resume & asyncio.to_thread offloading
"""

import asyncio
import hashlib
import inspect
import io
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from starlette.datastructures import Headers, UploadFile

from backend.config import FREE_AI_MENTOR_MONTHLY_LIMIT, FREE_ROADMAPS_LIMIT, MAX_LLM_PROMPT_CHARS
from backend.models.ai_mentor_personalization import GenerateRoadmapRequest
from backend.models.coupon import DiscountType
from backend.models.subscription import (
    AccessLevel,
    DEFAULT_FREE_ENTITLEMENTS,
    DEFAULT_PREMIUM_ENTITLEMENTS,
    EntitlementDetailDTO,
    FeatureKey,
    PlanCode,
)
from backend.routers.ai_mentor import (
    MentorChatRequest,
    ResumeReviewRequest,
    chat_mentor,
    generate_roadmap_endpoint,
    review_resume,
)
from backend.routers.learning import generate_skill_roadmap
from backend.routers.resume import (
    _execute_metered_builder_ai,
    _execute_resume_analysis_pipeline,
    extract_resume,
)
from backend.routers.support import SupportTicketRequest, submit_support_ticket
from backend.services.ai_mentor_quota_service import (
    QuotaReservationResult,
    QuotaStorageUnavailableError,
    make_quota_key,
)
from backend.services.auth_service import _verify_guest_id, is_valid_uuid, sanitize_or_generate_guest_id
from backend.services.coupon_service import CouponService
from backend.services.learning.roadmap_service import RoadmapRequest
from backend.services.payment_service import PaymentService
from backend.services.phonepe_service import PhonePeService
from backend.services.resume_extractor import ExtractionReport
from backend.services.resume_pdf_service import escape_reportlab_xml, generate_resume_pdf
from backend.services.resume_report_service import generate_resume_pdf_report
from backend.services.subscription_service import SubscriptionService
from backend.services.tech_news_service import (
    ALLOWED_LOGO_EXTS,
    ALLOWED_LOGO_TYPES,
    _validate_raster_image_bytes,
    upload_source_logo,
)


REPO_ROOT = Path(__file__).resolve().parents[2]
MIGRATION_P0_05 = REPO_ROOT / "supabase" / "migrations" / "20261208_harden_entitlements_and_payments.sql"


# ── P0-04: AI Cost Controls, Caps & Quota Refund/Fail-Closed Guards ─────────

def test_p0_04_free_tier_limits_are_numeric_and_clamped_from_null_db_seed():
    assert FREE_AI_MENTOR_MONTHLY_LIMIT >= 1
    assert FREE_ROADMAPS_LIMIT >= 1
    assert DEFAULT_FREE_ENTITLEMENTS[FeatureKey.AI_MENTOR.value].limit == FREE_AI_MENTOR_MONTHLY_LIMIT
    assert DEFAULT_FREE_ENTITLEMENTS[FeatureKey.ROADMAPS.value].limit == FREE_ROADMAPS_LIMIT
    assert DEFAULT_PREMIUM_ENTITLEMENTS[FeatureKey.AI_MENTOR.value].limit is None
    assert DEFAULT_PREMIUM_ENTITLEMENTS[FeatureKey.ROADMAPS.value].limit is None

    # Simulate stale DB seed returning limit_value=None on the FREE plan
    mock_sb = MagicMock()
    mock_sb.from_.return_value.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": str(uuid.uuid4()),
                "plan_entitlements": [
                    {"feature_key": "ai_mentor", "access_level": "limited", "limit_value": None},
                    {"feature_key": "roadmaps", "access_level": "limited", "limit_value": None},
                    {"feature_key": "saved_videos", "access_level": "limited", "limit_value": 1},
                ],
            }
        ]
    )

    uid = str(uuid.uuid4())
    SubscriptionService.invalidate_plan_entitlements_cache()
    try:
        with patch.object(SubscriptionService, "get_effective_plan", return_value=(PlanCode.FREE, False)), \
             patch("backend.services.subscription_service.get_supabase", return_value=mock_sb):
            ent = SubscriptionService.get_user_entitlements(uid)
            assert ent[FeatureKey.AI_MENTOR.value].limit == FREE_AI_MENTOR_MONTHLY_LIMIT
            assert ent[FeatureKey.ROADMAPS.value].limit == FREE_ROADMAPS_LIMIT
            assert ent[FeatureKey.SAVED_VIDEOS.value].limit == 1
    finally:
        SubscriptionService.invalidate_plan_entitlements_cache()


def test_p0_04_guest_token_rejects_unsigned_self_minted_ids():
    attacker_header = "guest_attacker_unlimited_01"
    db_id, signed_token = sanitize_or_generate_guest_id(attacker_header)

    assert db_id != attacker_header
    assert db_id.startswith("guest_")
    assert "." in signed_token
    assert _verify_guest_id(signed_token) == db_id

    # Verified signed token must be accepted idempotently
    same_id, same_token = sanitize_or_generate_guest_id(signed_token)
    assert same_id == db_id
    assert same_token == signed_token

    # Raw UUID continues to namespace deterministically into signed guest token
    raw_uuid = str(uuid.uuid4())
    ns_id, ns_token = sanitize_or_generate_guest_id(raw_uuid)
    assert ns_id != raw_uuid
    assert ns_id.startswith("guest_")
    assert _verify_guest_id(ns_token) == ns_id


def test_p0_04_roadmap_and_resume_prompt_length_caps():
    with pytest.raises(ValidationError):
        RoadmapRequest(skill="x" * 201)

    assert make_quota_key("user_1", period="2026-12", feature="roadmaps") == "feature_quota:v1:roadmaps:user_1:2026-12"
    assert make_quota_key("user_1", period="2026-12", feature="ai_mentor") == "ai_quota:v1:user_1:2026-12"

    from backend.routers.resume import ImproveBulletRequest, WritingFeedbackRequest, AnalyzeJDRequest
    with pytest.raises(ValidationError):
        ImproveBulletRequest(bullet="b" * (MAX_LLM_PROMPT_CHARS + 1))
    with pytest.raises(ValidationError):
        WritingFeedbackRequest(bullet="w" * (MAX_LLM_PROMPT_CHARS + 1))
    with pytest.raises(ValidationError):
        AnalyzeJDRequest(job_description="j" * 15001)


def test_p0_04_extract_resume_requires_get_current_user_id():
    sig = inspect.signature(extract_resume)
    dep = sig.parameters["current_user_id"].default
    assert getattr(dep, "dependency", None).__name__ == "get_current_user_id"


def test_p0_04_learning_roadmap_enforces_quota_for_guests_and_auth():
    async def _run():
        guest_id = "guest_6b84d2e54a07e549f5acc0a87f3f3d20"
        ent = EntitlementDetailDTO(access=AccessLevel.LIMITED, limit=2)
        req = RoadmapRequest(skill="Python Backend")

        # 1. Fail-closed 503 when Redis quota store is unavailable (guest)
        with patch("backend.routers.learning.reserve_ai_mentor_slot", side_effect=QuotaStorageUnavailableError("redis down")):
            with pytest.raises(HTTPException) as exc503:
                await generate_skill_roadmap(req=req, user_id=guest_id, entitlement=ent)
            assert exc503.value.status_code == 503

        # 2. 403 LIMIT_REACHED when guest exhausts Redis roadmap quota
        with patch("backend.routers.learning.reserve_ai_mentor_slot", return_value=QuotaReservationResult(allowed=False, count=2, reservation_id=None)):
            with pytest.raises(HTTPException) as exc403:
                await generate_skill_roadmap(req=req, user_id=guest_id, entitlement=ent)
            assert exc403.value.status_code == 403

        # 3. Releases reservation on downstream AI failure, commits on success
        with patch("backend.routers.learning.reserve_ai_mentor_slot", return_value=QuotaReservationResult(allowed=True, count=1, reservation_id="res-1")) as mock_res, \
             patch("backend.routers.learning.release_ai_mentor_slot") as mock_rel, \
             patch("backend.routers.learning.commit_ai_mentor_reservation") as mock_com, \
             patch("backend.routers.learning._generate_skill_roadmap_svc", new_callable=AsyncMock, side_effect=RuntimeError("llm boom")):
            with pytest.raises(RuntimeError):
                await generate_skill_roadmap(req=req, user_id=guest_id, entitlement=ent)
            mock_res.assert_called_once_with(guest_id, 2, None, "roadmaps")
            mock_rel.assert_called_once_with(guest_id, "res-1", None, "roadmaps")
            mock_com.assert_not_called()

        # 4. Authenticated UUID hitting DB roadmap cap gets 403 before calling LLM
        auth_uid = str(uuid.uuid4())
        with patch("backend.routers.learning._count_user_roadmaps_sync", return_value=2):
            with pytest.raises(HTTPException) as exc_auth_403:
                await generate_skill_roadmap(req=req, user_id=auth_uid, entitlement=ent)
            assert exc_auth_403.value.status_code == 403

    asyncio.run(_run())


def test_p0_04_ai_mentor_endpoints_enforce_and_refund_quota():
    async def _run():
        uid = str(uuid.uuid4())
        ent_ai = EntitlementDetailDTO(access=AccessLevel.LIMITED, limit=10)
        ent_rm = EntitlementDetailDTO(access=AccessLevel.LIMITED, limit=2)

        # /chat fails closed 503 on quota storage outage
        with patch("backend.routers.ai_mentor.get_ai_mentor_usage", side_effect=QuotaStorageUnavailableError("redis down")):
            with pytest.raises(HTTPException) as exc503:
                await chat_mentor(req=MentorChatRequest(message="Explain binary search"), current_user_id=uid, entitlement=ent_ai)
            assert exc503.value.status_code == 503

        # /ai-mentor/roadmaps rejects over-quota user & releases on error
        rm_req = GenerateRoadmapRequest(career_goal="Backend Engineer")
        with patch("backend.routers.ai_mentor.get_student_roadmaps", return_value=[{"id": "1"}, {"id": "2"}]):
            with pytest.raises(HTTPException) as exc403:
                await generate_roadmap_endpoint(req=rm_req, current_user_id=uid, entitlement=ent_rm)
            assert exc403.value.status_code == 403

        with patch("backend.routers.ai_mentor.get_student_roadmaps", return_value=[]), \
             patch("backend.routers.ai_mentor.reserve_ai_mentor_slot", return_value=QuotaReservationResult(allowed=True, count=1, reservation_id="rm-res")) as mock_res, \
             patch("backend.routers.ai_mentor.release_ai_mentor_slot") as mock_rel, \
             patch("backend.routers.ai_mentor.generate_student_roadmap", side_effect=ValueError("bad input")):
            with pytest.raises(HTTPException) as exc400:
                await generate_roadmap_endpoint(req=rm_req, current_user_id=uid, entitlement=ent_rm)
            assert exc400.value.status_code == 400
            mock_res.assert_called_once_with(uid, 2, None, "roadmaps")
            mock_rel.assert_called_once_with(uid, "rm-res", None, "roadmaps")

        # /review-resume refunds quota slot if AI falls back (evaluation_status != AI_SUCCESS)
        fake_ai_rep = SimpleNamespace(
            evaluation_status="AI_UNAVAILABLE_DETERMINISTIC_FALLBACK",
            content_quality_score=55.0,
            career_stage="fresher",
            summary_verdict="Fallback verdict",
            rewritten_bullets=[],
            improvements=[],
            model_dump=lambda: {"evaluation_status": "AI_UNAVAILABLE_DETERMINISTIC_FALLBACK"},
        )
        fake_det = SimpleNamespace(
            ats_compatibility_score=70.0,
            structure_score=75.0,
            career_stage_detected="fresher",
            findings=[],
            model_dump=lambda: {},
        )
        fake_kw = SimpleNamespace(keyword_match_percentage=60.0, matched_keywords=[], missing_keywords=[], missing=[], model_dump=lambda: {})
        fake_skill_ev = SimpleNamespace(technical_skills_score=65.0, demonstration_rate=50.0, model_dump=lambda: {})
        fake_proj = SimpleNamespace(projects_experience_score=60.0, model_dump=lambda: {})
        fake_edu = SimpleNamespace(education_certifications_score=70.0, model_dump=lambda: {})
        fake_cq = SimpleNamespace(content_quality_score=55.0, model_dump=lambda: {})
        fake_rec = SimpleNamespace(overall_qualitative_verdict="Solid", first_10_second_impression="Clear", recruiter_concerns=[], model_dump=lambda: {})
        fake_jm = SimpleNamespace(job_match_status="not_provided", job_match_score=0.0, model_dump=lambda: {})
        fake_bd = SimpleNamespace(model_dump=lambda: {})

        rr_req = ResumeReviewRequest(
            resume_text="Experienced software engineer with Python FastAPI PostgreSQL Docker CI/CD pipelines and distributed systems.",
            target_role="Backend Engineer",
        )
        with patch("backend.services.supabase_service.get_supabase", return_value=None), \
             patch("backend.routers.ai_mentor.get_ai_mentor_usage", return_value=0), \
             patch("backend.routers.ai_mentor.reserve_ai_mentor_slot", return_value=QuotaReservationResult(allowed=True, count=1, reservation_id="rr-res")), \
             patch("backend.routers.ai_mentor.commit_ai_mentor_reservation") as mock_com, \
             patch("backend.routers.ai_mentor.release_ai_mentor_slot") as mock_rel, \
             patch("backend.routers.ai_mentor.evaluate_resume_ats", return_value=fake_det), \
             patch("backend.routers.ai_mentor.match_keywords", return_value=fake_kw), \
             patch("backend.routers.ai_mentor.evaluate_resume_content", new_callable=AsyncMock, return_value=fake_ai_rep), \
             patch("backend.routers.ai_mentor.evaluate_projects", return_value=fake_proj), \
             patch("backend.routers.ai_mentor.evaluate_education_and_certifications", return_value=fake_edu), \
             patch("backend.routers.ai_mentor.evaluate_content_quality", return_value=fake_cq), \
             patch("backend.routers.ai_mentor.verify_skill_evidence", return_value=fake_skill_ev), \
             patch("backend.routers.ai_mentor.evaluate_recruiter_lens", return_value=fake_rec), \
             patch("backend.routers.ai_mentor.evaluate_job_match", return_value=fake_jm), \
             patch("backend.routers.ai_mentor.calculate_unified_resume_score", return_value=(64.0, fake_bd, "completed")):
            await review_resume(req=rr_req, current_user_id=uid, entitlement=ent_ai)
            mock_rel.assert_called_once_with(uid, "rr-res")
            mock_com.assert_not_called()

    asyncio.run(_run())


def test_p0_04_resume_builder_ai_metering_commits_and_refunds():
    async def _run():
        uid = str(uuid.uuid4())
        ent = EntitlementDetailDTO(access=AccessLevel.LIMITED, limit=10)

        # Commits when used_ai=True
        with patch("backend.routers.resume.get_ai_mentor_usage", return_value=1), \
             patch("backend.routers.resume.reserve_ai_mentor_slot", return_value=QuotaReservationResult(allowed=True, count=2, reservation_id="b-1")), \
             patch("backend.routers.resume.commit_ai_mentor_reservation") as mock_com, \
             patch("backend.routers.resume.release_ai_mentor_slot") as mock_rel:
            async def _ok_factory():
                return ({"suggestions": ["Led API migration"]}, True)
            out = await _execute_metered_builder_ai(uid, ent, _ok_factory)
            assert out == {"suggestions": ["Led API migration"]}
            mock_com.assert_called_once_with(uid, "b-1")
            mock_rel.assert_not_called()

        # Refunds when used_ai=False (deterministic fallback)
        with patch("backend.routers.resume.get_ai_mentor_usage", return_value=1), \
             patch("backend.routers.resume.reserve_ai_mentor_slot", return_value=QuotaReservationResult(allowed=True, count=2, reservation_id="b-2")), \
             patch("backend.routers.resume.commit_ai_mentor_reservation") as mock_com, \
             patch("backend.routers.resume.release_ai_mentor_slot") as mock_rel:
            async def _fb_factory():
                return ({"suggestions": ["Fallback"]}, False)
            await _execute_metered_builder_ai(uid, ent, _fb_factory)
            mock_rel.assert_called_once_with(uid, "b-2")
            mock_com.assert_not_called()

    asyncio.run(_run())


# ── P0-05: Payment Integrity, PhonePe Production Guards & Coupon Accounting ─

def test_p0_05_create_order_fails_closed_on_db_loss():
    uid = str(uuid.uuid4())
    plan = SimpleNamespace(
        id=str(uuid.uuid4()),
        code="premium_monthly",
        name="Premium Monthly",
        price_in_paise=9900,
        currency="INR",
        duration_days=30,
        is_active=True,
    )

    # 1. Production with get_supabase() == None -> 503
    with patch("backend.services.subscription_service.SubscriptionService.get_plan_by_code", return_value=plan), \
         patch("backend.services.payment_service.IS_PRODUCTION", True), \
         patch("backend.services.payment_service.get_supabase", return_value=None):
        with pytest.raises(HTTPException) as exc:
            PaymentService.create_order(user_id=uid, plan_code=PlanCode.PREMIUM_MONTHLY)
        assert exc.value.status_code == 503

    # 2. DB insert exception -> 503 (never silently continues without payment_transactions row)
    bad_sb = MagicMock()
    bad_sb.from_.return_value.insert.return_value.execute.side_effect = RuntimeError("db error")
    with patch("backend.services.subscription_service.SubscriptionService.get_plan_by_code", return_value=plan), \
         patch("backend.services.payment_service.get_supabase", return_value=bad_sb):
        with pytest.raises(HTTPException) as exc2:
            PaymentService.create_order(user_id=uid, plan_code=PlanCode.PREMIUM_MONTHLY)
        assert exc2.value.status_code == 503

    # 3. DB insert returns empty data -> 503
    empty_sb = MagicMock()
    empty_sb.from_.return_value.insert.return_value.execute.return_value = SimpleNamespace(data=[])
    with patch("backend.services.subscription_service.SubscriptionService.get_plan_by_code", return_value=plan), \
         patch("backend.services.payment_service.get_supabase", return_value=empty_sb):
        with pytest.raises(HTTPException) as exc3:
            PaymentService.create_order(user_id=uid, plan_code=PlanCode.PREMIUM_MONTHLY)
        assert exc3.value.status_code == 503


def test_p0_05_webhook_handles_coupon_exhaustion_and_preserves_success_state():
    wh_user, wh_pass = "u", "p"
    auth_hdr = hashlib.sha256(f"{wh_user}:{wh_pass}".encode("utf-8")).hexdigest()
    tx_id = str(uuid.uuid4())
    uid = str(uuid.uuid4())
    plan_id = str(uuid.uuid4())

    # 1. RPC returning COUPON_EXHAUSTED_OR_INVALID stops processing without fallback provisioning
    mock_sb = MagicMock()
    mock_sb.from_.return_value.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(
        data=[{
            "id": tx_id,
            "user_id": uid,
            "plan_id": plan_id,
            "merchant_order_id": "order_coupon_exhausted",
            "amount_in_paise": 5000,
            "currency": "INR",
            "status": "pending",
            "subscription_id": None,
            "subscription_plans": {"code": "premium_monthly", "duration_days": 30},
        }]
    )
    mock_sb.rpc.return_value.execute.return_value = SimpleNamespace(
        data={"success": False, "error": "COUPON_EXHAUSTED_OR_INVALID", "message": "Coupon limit reached."}
    )
    raw_ok = json.dumps({
        "event": "checkout.order.completed",
        "payload": {
            "merchantOrderId": "order_coupon_exhausted",
            "orderId": "PP_1",
            "state": "COMPLETED",
            "amount": 5000,
            "currency": "INR",
        },
    })
    with patch("backend.services.phonepe_service.PHONEPE_WEBHOOK_USERNAME", wh_user), \
         patch("backend.services.phonepe_service.PHONEPE_WEBHOOK_PASSWORD", wh_pass), \
         patch("backend.services.payment_service.get_supabase", return_value=mock_sb), \
         patch("backend.services.subscription_service.SubscriptionService.activate_or_extend_subscription") as mock_act:
        out = PaymentService.process_webhook(authorization_header=auth_hdr, raw_body=raw_ok)
        assert out["success"] is False
        assert out["status"] == "failed"
        mock_act.assert_not_called()

    # 2. Failed callback must NOT overwrite already-succeeded order
    mock_sb_done = MagicMock()
    mock_sb_done.from_.return_value.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(
        data=[{
            "id": tx_id,
            "user_id": uid,
            "plan_id": plan_id,
            "merchant_order_id": "order_already_paid",
            "amount_in_paise": 9900,
            "currency": "INR",
            "status": "success",
            "subscription_id": str(uuid.uuid4()),
            "subscription_plans": {"code": "premium_monthly", "duration_days": 30},
        }]
    )
    raw_fail = json.dumps({
        "event": "checkout.order.failed",
        "payload": {
            "merchantOrderId": "order_already_paid",
            "orderId": "PP_2",
            "state": "FAILED",
            "amount": 9900,
            "currency": "INR",
        },
    })
    with patch("backend.services.phonepe_service.PHONEPE_WEBHOOK_USERNAME", wh_user), \
         patch("backend.services.phonepe_service.PHONEPE_WEBHOOK_PASSWORD", wh_pass), \
         patch("backend.services.payment_service.get_supabase", return_value=mock_sb_done):
        res = PaymentService.process_webhook(authorization_header=auth_hdr, raw_body=raw_fail)
        assert res["status"] == "success"
        mock_sb_done.from_.return_value.update.assert_not_called()


def test_p0_05_coupon_service_fails_closed_and_rolls_back_on_conflict():
    CouponService._reset_memory_store()
    cid = str(uuid.uuid4())
    uid = str(uuid.uuid4())
    CouponService._memory_coupons[cid] = {
        "id": cid,
        "code": "FREE100",
        "discount_type": DiscountType.PERCENTAGE.value,
        "discount_value": 100,
        "is_active": True,
        "max_uses": 5,
        "max_uses_per_user": 1,
        "used_count": 0,
        "min_order_in_paise": 0,
        "eligible_plan_codes": ["premium_monthly"],
        "expires_at": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    mock_sb = MagicMock()
    mock_sb.from_.return_value.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(
        data=[{"used_count": 0, "max_uses": 5}]
    )
    # Non-UUID payment_transaction_id with active DB must fail closed 503 and roll back memory used_count
    with patch("backend.services.coupon_service.get_supabase", return_value=mock_sb):
        with pytest.raises(HTTPException) as exc503:
            CouponService.claim_and_record_free_coupon(
                coupon_id=cid,
                user_id=uid,
                payment_transaction_id="non-uuid-tx",
                plan_code="premium_monthly",
                discount_in_paise=9900,
                original_amount_in_paise=9900,
            )
        assert exc503.value.status_code == 503
        assert CouponService._memory_coupons[cid]["used_count"] == 0

    # Optimistic lock conflict on coupons.used_count update raises 409 & rolls back
    tx_uuid = str(uuid.uuid4())
    conflict_sb = MagicMock()

    def _from_side_effect(table_name: str):
        tbl = MagicMock()
        if table_name == "coupons":
            tbl.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(data=[{"used_count": 0, "max_uses": 5}])
            tbl.update.return_value.eq.return_value.eq.return_value.execute.return_value = SimpleNamespace(data=[])
        elif table_name == "coupon_redemptions":
            tbl.select.return_value.eq.return_value.eq.return_value.execute.return_value = SimpleNamespace(data=[])
            tbl.insert.return_value.execute.return_value = SimpleNamespace(data=[{"id": str(uuid.uuid4())}])
        return tbl

    conflict_sb.from_.side_effect = _from_side_effect
    with patch("backend.services.coupon_service.get_supabase", return_value=conflict_sb):
        with pytest.raises(HTTPException) as exc409:
            CouponService.claim_and_record_free_coupon(
                coupon_id=cid,
                user_id=uid,
                payment_transaction_id=tx_uuid,
                plan_code="premium_monthly",
                discount_in_paise=9900,
                original_amount_in_paise=9900,
            )
        assert exc409.value.status_code == 409
        assert CouponService._memory_coupons[cid]["used_count"] == 0

    CouponService._reset_memory_store()


def test_p0_05_phonepe_production_guards_and_no_auto_escalation():
    src = (REPO_ROOT / "backend" / "services" / "phonepe_service.py").read_text(encoding="utf-8")
    assert "retrying with Env.PRODUCTION" not in src

    with patch("backend.services.phonepe_service.IS_PRODUCTION", True), \
         patch("backend.services.phonepe_service.PHONEPE_ENV", "SANDBOX"), \
         patch("backend.services.phonepe_service.get_phonepe_client", return_value=None):
        with pytest.raises(RuntimeError, match="PHONEPE_ENV"):
            PhonePeService.create_checkout_order("order_1", 9900, "https://www.skillscatalyst.in/pricing")

    with patch("backend.services.phonepe_service.IS_PRODUCTION", True), \
         patch("backend.services.phonepe_service.PHONEPE_ENV", "PRODUCTION"), \
         patch("backend.services.phonepe_service.get_phonepe_client", return_value=None):
        with pytest.raises(ValueError, match="HTTPS"):
            PhonePeService.create_checkout_order("order_1", 9900, "http://insecure.local/cb")
        with pytest.raises(RuntimeError, match="credentials"):
            PhonePeService.create_checkout_order("order_1", 9900, "https://www.skillscatalyst.in/pricing")


def test_p0_05_builder_version_uses_valid_uuid_for_analysis_id():
    from backend.services.resume_builder_service import save_builder_version

    uid = str(uuid.uuid4())
    doc_id = str(uuid.uuid4())
    series_id = str(uuid.uuid4())
    doc = {
        "id": doc_id,
        "user_id": uid,
        "title": "Engineer CV",
        "selected_template": "sb2nov",
        "target_role": "Backend Engineer",
        "resume_series_id": series_id,
        "structured_resume_data": {
            "fullName": "Test Candidate",
            "role": "Backend Engineer",
            "summary": "Built FastAPI and PostgreSQL services for production workloads.",
            "experience": [{"company": "Acme", "role": "SWE", "bullets": ["Cut latency by 25%"]}],
            "projects": [],
            "skills": {"languages": ["Python"]},
            "education": [],
        },
    }
    captured = {}

    def _capture_persist(**kwargs):
        captured.update(kwargs)
        return {"id": kwargs["analysis_id"], "version_number": 1}

    mock_sb = MagicMock()
    mock_sb.from_.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[{"id": str(uuid.uuid4()), "version_number": 1}]
    )

    with patch("backend.services.resume_builder_service.get_supabase", return_value=mock_sb), \
         patch("backend.services.resume_builder_service.get_builder_document", return_value=doc), \
         patch("backend.services.resume_builder_service.list_builder_versions", return_value=[]), \
         patch("backend.services.resume_builder_service.get_next_version_number", return_value=1), \
         patch("backend.services.resume_builder_service.get_latest_analysis_id_for_series", return_value=None), \
         patch("backend.services.resume_builder_service.persist_resume_analysis", side_effect=_capture_persist):
        save_builder_version(doc_id, uid, run_ats_eval=True)

    assert "analysis_id" in captured
    assert is_valid_uuid(captured["analysis_id"]) is True


def test_p0_05_hardening_migration_contains_expected_invariants():
    assert MIGRATION_P0_05.exists()
    sql = MIGRATION_P0_05.read_text(encoding="utf-8")

    for snippet in (
        "limit_value = 10",
        "limit_value = 2",
        "uq_user_subscriptions_one_active_per_user",
        "pg_advisory_xact_lock",
        "COUPON_EXHAUSTED_OR_INVALID",
        "ARRAY['image/jpeg', 'image/png', 'image/webp']",
        "tech-news-logos",
    ):
        assert snippet in sql

    for tag in ("$migration$", "$sql$", "$fn$"):
        cnt = sql.count(tag)
        assert cnt > 0 and cnt % 2 == 0, f"Unbalanced dollar quote tag {tag}: {cnt}"


# ── P0-06: ReportLab XML Escaping, SVG Upload Blocking & Email XSS Guards ──

def test_p0_06_reportlab_pdfs_escape_malicious_xml_and_special_chars():
    assert escape_reportlab_xml(None) == ""
    assert escape_reportlab_xml('<script>alert("x")</script> & \'test\'') == (
        "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &apos;test&apos;"
    )

    malicious_resume = {
        "fullName": 'Alice <script>alert(1)</script> & "Bob"',
        "role": "R&D <Engineer> 'Lead'",
        "email": "alice+dev@example.com",
        "summary": "Built <xml> parsers & C++ pipelines with <5ms p99 latency & >99% uptime.",
        "experience": [
            {
                "company": "AT&T <Labs>",
                "role": "Staff & Principal <Dev>",
                "bullets": ["Reduced <tag> errors by 40% & saved $10k/mo"],
            }
        ],
        "projects": [{"name": "A&B <Engine>", "tech": "C++ & <Rust>", "bullets": ["Handled x < y && z > 0"]}],
        "education": [{"institution": "MIT & Co", "degree": "B.S.", "fieldOfStudy": "CS <AI>"}],
        "skills": {"Languages": ["C++", "Python & <SQL>"]},
        "certifications": [{"name": "AWS <Sec>", "issuer": "Amazon & AWS", "date": "2026"}],
        "achievements": [{"title": "Winner <2026>", "description": "Rank #1 & top 0.1%"}],
    }
    pdf_buf = generate_resume_pdf(malicious_resume, template_id="modern-cv")
    assert pdf_buf.getvalue().startswith(b"%PDF-")

    mock_record = {
        "id": str(uuid.uuid4()),
        "original_filename": 'resume_<bad>&"test".pdf',
        "overall_score": 82,
        "ats_score": 78,
        "content_score": 85,
        "skills_score": 80,
        "structure_score": 84,
        "target_role": "Backend <Engineer> & Architect",
        "created_at": "2026-12-07T00:00:00Z",
        "analysis_result": {
            "summary": "Strong <backend> experience & SQL tuning <10ms.",
            "strengths": ["FastAPI & <Async> depth"],
            "weaknesses": ["Missing <K8s> & Terraform"],
            "ats_analysis": {"issues": ["Unclosed <tag> & special chars"]},
            "keyword_analysis": {"matched_keywords": ["Python", "C++ & <Go>"], "missing_keywords": ["gRPC <v2>"]},
            "ai_evaluation": {
                "summary": "Summary with <script> & ampersand",
                "section_evaluations": {
                    "experience": "Clear <metrics> & scope",
                    "projects": "Hands-on <systems> & scale",
                    "skills": "Python & <Rust>",
                    "education": "CS & <Math>",
                },
                "recommendations": ["Add <P1> metrics & KPIs"],
            },
            "extraction": {"sections_detected": ["Skills & <Projects>"], "total_years_experience": 3},
        },
    }
    with patch("backend.services.resume_report_service.get_resume_analysis_by_id", return_value=mock_record):
        report_bytes = generate_resume_pdf_report(str(uuid.uuid4()), mock_record["id"])
    assert report_bytes.startswith(b"%PDF-")


def test_p0_06_tech_news_logo_upload_blocks_svg_and_magic_mismatch():
    assert ".svg" not in ALLOWED_LOGO_EXTS
    assert "image/svg+xml" not in ALLOWED_LOGO_TYPES

    svg_payload = b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'
    with pytest.raises(HTTPException) as exc_svg:
        _validate_raster_image_bytes(svg_payload, ".png")
    assert exc_svg.value.status_code == 400
    assert "SVG" in exc_svg.value.detail

    async def _run():
        disguised_upload = UploadFile(
            file=io.BytesIO(svg_payload),
            filename="evil.png",
            headers=Headers({"content-type": "image/png"}),
        )
        with pytest.raises(HTTPException) as exc_up:
            await upload_source_logo(disguised_upload, str(uuid.uuid4()))
        assert exc_up.value.status_code == 400

    asyncio.run(_run())


def test_p0_06_support_ticket_escapes_html_and_strips_crlf_headers():
    captured_calls = []

    def _fake_send_email(**kwargs):
        captured_calls.append(kwargs)

    async def _run():
        payload = SupportTicketRequest(
            name='Eve <script>alert(1)</script>',
            email='attacker@example.com\r\nBcc:victim@example.com',
            phone='123<img src=x>',
            category='Billing & <b>Sub</b>',
            subject='Help\r\nCc:evil@example.com <svg>',
            message='Detailed issue with <script>alert("xss")</script> payload inside body.',
        )
        with patch("backend.routers.support.send_email", side_effect=_fake_send_email):
            resp = await submit_support_ticket(payload)
        assert resp.success is True

    asyncio.run(_run())
    assert len(captured_calls) == 2

    admin_mail, user_mail = captured_calls[0], captured_calls[1]
    assert "\r" not in admin_mail["subject"] and "\n" not in admin_mail["subject"]
    assert "\r" not in admin_mail["reply_to"] and "\n" not in admin_mail["reply_to"]
    assert "\r" not in user_mail["to"] and "\n" not in user_mail["to"]

    assert "<script>" not in admin_mail["html"]
    assert "<img " not in admin_mail["html"]
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in admin_mail["html"]

    assert "<script>" not in user_mail["html"]
    assert "Detailed issue with" not in user_mail["html"]
