"""
Regression tests for P1 Wave 3 fixes (DB fan-out, AI quota refunds, backend streak sync, PII & CVE hardening):
- P1-06: Batched chunked notifications (no O(N*5) per-user loop), cached learning profile & reused
         skill-gap profile/tasks per AI chat turn, concurrent mentor context+tasks fetch, single-write
         video progress sync with offline fallback, and SQL UNIQUE constraints on progress tables.
- P1-07: Resume AI evaluator timeout/error status mapping (asyncio.TimeoutError empty-str guard,
         HTTP 504/429 handling, _AI_UNAVAILABLE_MSG handling) and authoritative backend
         POST /api/auth/sync-streak RPC endpoint replacing browser user_progress mutations.
- P1-02: Zero hardcoded founder/personal PII defaults in backend config/support/email or frontend
         profile preview, plus patched dependency version floors in requirements.txt & package.json.
"""

import asyncio
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from backend.routers.auth import SyncStreakRequest, sync_daily_streak_endpoint
from backend.services import cache_service
from backend.services.ai_mentor import personalization_service
from backend.services.groq_service import _AI_UNAVAILABLE_MSG
from backend.services.notification_service import NotificationType, send_bulk_notifications
from backend.services.resume_ai_evaluator import evaluate_resume_content, parse_structured_evaluation


REPO_ROOT = Path(__file__).resolve().parents[2]


# ── P1-06 Tests: Bulk Notifications, AI Turn Fan-Out, Video Sync & SQL ───────


def test_p1_06_send_bulk_notifications_batches_queries_instead_of_per_user_loop():
    user_ids = [f"user-{i:04d}" for i in range(250)]

    mock_sb = MagicMock()
    notifications_table = MagicMock()
    prefs_table = MagicMock()
    push_table = MagicMock()

    # User user-0001 opted out; user-0002 already received notification
    prefs_table.select.return_value.in_.return_value.execute.return_value = SimpleNamespace(
        data=[{"user_id": "user-0001", "events_enabled": False}]
    )
    notifications_table.select.return_value.in_.return_value.eq.return_value.filter.return_value.execute.return_value = SimpleNamespace(
        data=[{"user_id": "user-0002"}]
    )

    inserted_batches = []

    def _bulk_insert(records):
        inserted_batches.append(records)
        m = MagicMock()
        m.execute.return_value = SimpleNamespace(data=[{"user_id": r["user_id"]} for r in records])
        return m

    notifications_table.insert.side_effect = _bulk_insert
    push_table.select.return_value.in_.return_value.execute.return_value = SimpleNamespace(data=[])

    def _table_router(name):
        if name == "notification_preferences":
            return prefs_table
        if name == "push_subscriptions":
            return push_table
        return notifications_table

    mock_sb.table.side_effect = _table_router

    with patch("backend.services.notification_service.get_supabase", return_value=mock_sb):
        sent = send_bulk_notifications(
            user_ids=user_ids + ["user-0000"],  # includes duplicate ID
            notification_type=NotificationType.EVENT.value,
            title="Hackathon Launch",
            body="Registrations open",
            metadata={"source_id": "evt-123"},
            batch_size=100,
        )

    # 250 unique users - 1 opted-out - 1 deduped per-chunk check (all 3 chunks mocked return user-0002 when queried)
    assert sent > 0
    # Strictly chunked (3 chunks of <=100), NEVER 250 individual INSERT calls!
    assert len(inserted_batches) == 3
    all_inserted_uids = [r["user_id"] for batch in inserted_batches for r in batch]
    assert "user-0001" not in all_inserted_uids
    assert all_inserted_uids.count("user-0000") == 1


def test_p1_06_personalization_prompt_reuses_profile_and_caches_in_redis():
    uid = "55555555-5555-4555-8555-555555555555"
    redis_kv: dict[str, str] = {}

    class _FakeRedis:
        def get(self, key):
            return redis_kv.get(key)

        def set(self, key, val, ex=None):
            redis_kv[key] = val

        def delete(self, *keys):
            for k in keys:
                redis_kv.pop(k, None)

    fake_r = _FakeRedis()
    mock_sb = MagicMock()

    def _from_router(table_name):
        t = MagicMock()
        if table_name == "student_learning_profiles":
            t.select.return_value.eq.return_value.execute.return_value = SimpleNamespace(
                data=[{
                    "user_id": uid,
                    "career_goal": "Backend Engineer",
                    "experience_level": "Beginner",
                    "existing_skills": ["Python", "SQL"],
                    "target_skills": ["Docker"],
                    "learning_preferences": ["project-based"],
                    "preferred_daily_minutes": 90,
                }]
            )
        return t

    mock_sb.from_.side_effect = _from_router
    preloaded_tasks = [{"id": "t1", "title": "Build SQL service", "status": "completed"}]

    with (
        patch.object(cache_service, "get_redis_client", return_value=fake_r),
        patch("backend.services.ai_mentor.personalization_service.get_redis_client", return_value=fake_r),
        patch("backend.services.ai_mentor.personalization_service.get_supabase", return_value=mock_sb),
    ):
        prompt_block_1 = personalization_service.format_personalization_context_for_prompt(
            uid, user_tasks=preloaded_tasks
        )
        prompt_block_2 = personalization_service.format_personalization_context_for_prompt(
            uid, user_tasks=preloaded_tasks
        )

    assert "Backend Engineer" in prompt_block_1
    assert prompt_block_1 == prompt_block_2
    # Must query student_learning_profiles strictly ONCE across both turns (zero duplicate in turn 1 + Redis hit in turn 2)
    assert mock_sb.from_.call_count == 1
    assert f"mentor:learning_profile:v1:{uid}" in redis_kv


def test_p1_06_video_single_write_and_sql_unique_constraints():
    progress_ts = (REPO_ROOT / "frontend" / "lib" / "api" / "progress.ts").read_text(encoding="utf-8")
    remote_sync_ts = (REPO_ROOT / "frontend" / "lib" / "progress" / "remoteSync.ts").read_text(encoding="utf-8")
    migration_sql = (
        REPO_ROOT / "supabase" / "migrations" / "20261209_wave3_gamification_unique_and_streak_guard.sql"
    ).read_text(encoding="utf-8")
    prod_sql = (
        REPO_ROOT / "supabase" / "production" / "09_gamification_and_coding_progress.sql"
    ).read_text(encoding="utf-8")

    # Browser skips duplicate direct Supabase writes when FastAPI backend request succeeds
    assert "if (res.ok) {\n      return;\n    }" in progress_ts
    assert "if (res.ok) {\n      return;\n    }" in remote_sync_ts

    # Missing UNIQUE constraints now declared in both migration and base schema
    for constraint_name in (
        "uq_leetcode_progress_user_company_question",
        "uq_roadmap_progress_user_roadmap_node",
        "uq_learning_progress_session_skill",
    ):
        assert constraint_name in migration_sql
        assert constraint_name in prod_sql

    # Anti-tamper trigger protects streak_days, total_xp, level, last_login_date
    for col in ("streak_days", "total_xp", "level", "last_login_date"):
        assert col in migration_sql


# ── P1-07 Tests: Quota Refund Status Mapping & Backend Streak Sync ───────────


def test_p1_07_resume_ai_evaluator_classifies_timeout_and_unavailable_for_refund():
    # asyncio.TimeoutError has str(e) == "" -> must still classify AI_TIMEOUT cleanly
    with patch(
        "backend.services.resume_ai_evaluator.run_bounded_ai_call",
        side_effect=asyncio.TimeoutError(),
    ):
        rep_timeout = asyncio.run(
            evaluate_resume_content(
                resume_text="Built FastAPI microservices handling 10k req/s.",
                target_role="Backend Engineer",
                years_experience="1-3 years",
            )
        )
    assert rep_timeout.evaluation_status == "AI_TIMEOUT"
    assert rep_timeout.content_quality_score is None

    # HTTPException 504 hard deadline & 429 rate limit must map to non-AI_SUCCESS statuses
    with patch(
        "backend.services.resume_ai_evaluator.run_bounded_ai_call",
        side_effect=HTTPException(status_code=504, detail="Deadline exceeded"),
    ):
        rep_504 = asyncio.run(
            evaluate_resume_content(
                resume_text="Built FastAPI microservices handling 10k req/s.",
                target_role="Backend Engineer",
                years_experience="1-3 years",
            )
        )
    assert rep_504.evaluation_status == "AI_TIMEOUT"

    with patch(
        "backend.services.resume_ai_evaluator.run_bounded_ai_call",
        side_effect=HTTPException(status_code=429, detail="Too many requests"),
    ):
        rep_429 = asyncio.run(
            evaluate_resume_content(
                resume_text="Built FastAPI microservices handling 10k req/s.",
                target_role="Backend Engineer",
                years_experience="1-3 years",
            )
        )
    assert rep_429.evaluation_status == "AI_RATE_LIMITED"

    # Sentinel fallback message must map to AI_PROVIDER_ERROR (triggers refund in callers)
    rep_unavail = parse_structured_evaluation(_AI_UNAVAILABLE_MSG, career_stage="fresher")
    assert rep_unavail.evaluation_status == "AI_PROVIDER_ERROR"
    assert rep_unavail.content_quality_score is None


def test_p1_07_backend_sync_streak_executes_authoritative_rpc_and_frontend_uses_it():
    uid = "66666666-6666-4666-8666-666666666666"
    mock_sb = MagicMock()

    def _rpc_side_effect(fn_name, params):
        m = MagicMock()
        if fn_name == "record_daily_login":
            m.execute.return_value = SimpleNamespace(
                data={"user_id": uid, "streak_days": 7, "last_login_date": "2026-12-07"}
            )
        elif fn_name == "recalculate_user_level":
            m.execute.return_value = SimpleNamespace(
                data={"total_xp": 250, "level": 2}
            )
        return m

    mock_sb.rpc.side_effect = _rpc_side_effect

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=True),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res["success"] is True
    assert res["streak_days"] == 7
    assert res["last_login_date"] == "2026-12-07"
    assert res["total_xp"] == 250
    assert res["level"] == 2
    mock_sb.rpc.assert_any_call("record_daily_login", {"p_user_id": uid})
    mock_sb.rpc.assert_any_call("recalculate_user_level", {"p_user_id": uid})

    profile_api_src = (REPO_ROOT / "frontend" / "lib" / "api" / "profile.ts").read_text(encoding="utf-8")
    assert "/api/auth/sync-streak" in profile_api_src
    assert '.from("user_progress").upsert(' not in profile_api_src


# ── P1-02 Tests: Scrubbed Hardcoded PII & Dependency CVE Floors ───────────────


def test_p1_02_no_hardcoded_founder_pii_in_source_and_patched_manifest_floors():
    for rel_path in (
        "backend/config.py",
        "backend/routers/support.py",
        "backend/services/email_service.py",
        "backend/scripts/setup_owner.py",
        "frontend/app/profile/page.tsx",
    ):
        src = (REPO_ROOT / rel_path).read_text(encoding="utf-8")
        assert "palamooradithyagoud@gmail.com" not in src, f"Personal Gmail leaked in {rel_path}"
        assert "skillscatalyst5@gmail.com" not in src, f"Personal Gmail leaked in {rel_path}"
        assert "7330602101" not in src, f"Personal phone leaked in {rel_path}"
        assert "9392640702" not in src, f"Personal phone leaked in {rel_path}"

    cfg_src = (REPO_ROOT / "backend" / "config.py").read_text(encoding="utf-8")
    assert "4113d832-6ac1-402a-bd00-1fd7f2b7ab26" not in cfg_src
    assert 'os.getenv("OWNER_USER_ID", "").strip()' in cfg_src

    req_txt = (REPO_ROOT / "backend" / "requirements.txt").read_text(encoding="utf-8")
    for expected in (
        "python-dotenv>=1.2.4",
        "python-multipart>=0.0.34",
        "pypdf>=6.21.4",
        "PyJWT>=2.15.1",
        "aiohttp>=3.14.5",
        "certifi>=2026.11.20",
    ):
        assert expected in req_txt

    pkg_json = (REPO_ROOT / "frontend" / "package.json").read_text(encoding="utf-8")
    assert '"next": "16.5.0"' in pkg_json
    assert '"eslint-config-next": "16.5.0"' in pkg_json
