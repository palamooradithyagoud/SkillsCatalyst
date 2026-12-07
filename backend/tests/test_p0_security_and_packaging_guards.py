"""
Regression tests for P0-02 (Supabase RLS), P0-03 (Answer keys & RPCs),
and P0-08 (requirements split & delete_all_auth_users safety guards).
"""

from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from backend.scripts import delete_all_auth_users


REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
MIGRATIONS_DIR = REPO_ROOT / "supabase" / "migrations"
HARDENING_MIGRATION = MIGRATIONS_DIR / "20261207_harden_rls_and_security_definer_rpcs.sql"


# ── P0-08: Requirements Split ────────────────────────────────────────────────

def test_production_requirements_exclude_locust():
    prod_reqs = (BACKEND_DIR / "requirements.txt").read_text(encoding="utf-8")
    lines = [
        line.strip().lower()
        for line in prod_reqs.splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    assert not any(line.startswith("locust") for line in lines), (
        "locust must not be included in production backend/requirements.txt"
    )


def test_dev_requirements_include_base_and_locust():
    dev_reqs = (BACKEND_DIR / "requirements-dev.txt").read_text(encoding="utf-8")
    lines = [
        line.strip()
        for line in dev_reqs.splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    assert "-r requirements.txt" in lines
    assert any(line.lower().startswith("locust") for line in lines)


# ── P0-08: Destructive Auth Cleanup Script Guards ────────────────────────────

def test_delete_all_auth_users_has_no_hardcoded_prod_url():
    src = (BACKEND_DIR / "scripts" / "delete_all_auth_users.py").read_text(encoding="utf-8")
    assert "zzjxprhapptjoziwdcro" not in src
    assert "supabase.co" not in src


def test_delete_all_auth_users_requires_confirm_flag(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("SUPABASE_URL", "https://staging.example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "test-service-key")

    with patch("backend.scripts.delete_all_auth_users.create_client") as mock_client:
        exit_code = delete_all_auth_users.delete_all_users(["--target-url", "https://staging.example.supabase.co"])

    assert exit_code == 1
    mock_client.assert_not_called()


@pytest.mark.parametrize("env_value", ["", "production", "prod", "PRODUCTION"])
def test_delete_all_auth_users_blocks_unset_or_prod_environment(monkeypatch, env_value):
    for var in delete_all_auth_users.ENV_VAR_NAMES:
        monkeypatch.delenv(var, raising=False)
    if env_value:
        monkeypatch.setenv("ENVIRONMENT", env_value)
    monkeypatch.setenv("SUPABASE_URL", "https://staging.example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "test-service-key")

    with patch("backend.scripts.delete_all_auth_users.create_client") as mock_client:
        exit_code = delete_all_auth_users.delete_all_users(
            ["--confirm", "--target-url", "https://staging.example.supabase.co"]
        )

    assert exit_code == 1
    mock_client.assert_not_called()


def test_delete_all_auth_users_blocks_mixed_prod_signal(monkeypatch):
    for var in delete_all_auth_users.ENV_VAR_NAMES:
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("RAILWAY_ENVIRONMENT", "production")
    monkeypatch.setenv("SUPABASE_URL", "https://staging.example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "test-service-key")

    with patch("backend.scripts.delete_all_auth_users.create_client") as mock_client:
        exit_code = delete_all_auth_users.delete_all_users(
            ["--confirm", "--target-url", "https://staging.example.supabase.co"]
        )

    assert exit_code == 1
    mock_client.assert_not_called()


def test_delete_all_auth_users_requires_matching_target_url(monkeypatch):
    for var in delete_all_auth_users.ENV_VAR_NAMES:
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("SUPABASE_URL", "https://staging.example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "test-service-key")

    with patch("backend.scripts.delete_all_auth_users.create_client") as mock_client:
        exit_code = delete_all_auth_users.delete_all_users(
            ["--confirm", "--target-url", "https://other.example.supabase.co"]
        )

    assert exit_code == 1
    mock_client.assert_not_called()


def test_delete_all_auth_users_runs_only_with_all_guards_satisfied(monkeypatch):
    for var in delete_all_auth_users.ENV_VAR_NAMES:
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("SUPABASE_URL", "https://staging.example.supabase.co/")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "test-service-key")

    mock_sb = MagicMock()
    mock_sb.auth.admin.list_users.side_effect = [
        [SimpleNamespace(id="user-1")],
        [],
    ]

    with patch("backend.scripts.delete_all_auth_users.create_client", return_value=mock_sb) as mock_client:
        exit_code = delete_all_auth_users.delete_all_users(
            ["--confirm", "--target-url", "https://staging.example.supabase.co"]
        )

    assert exit_code == 0
    mock_client.assert_called_once_with("https://staging.example.supabase.co", "test-service-key")
    mock_sb.auth.admin.delete_user.assert_called_once_with("user-1")


# ── P0-02 & P0-03: Hardening Migration Invariants ────────────────────────────

def test_hardening_migration_sorts_latest_and_contains_expected_guards():
    assert HARDENING_MIGRATION.exists()
    sql_files = sorted(p.name for p in MIGRATIONS_DIR.glob("*.sql"))
    assert HARDENING_MIGRATION.name in sql_files
    assert "20261208_harden_entitlements_and_payments.sql" in sql_files
    assert (
        sql_files.index("20261208_harden_entitlements_and_payments.sql")
        > sql_files.index(HARDENING_MIGRATION.name)
    )
    assert "20261209_wave3_gamification_unique_and_streak_guard.sql" in sql_files
    assert (
        sql_files.index("20261209_wave3_gamification_unique_and_streak_guard.sql")
        > sql_files.index("20261208_harden_entitlements_and_payments.sql")
    )

    sql = HARDENING_MIGRATION.read_text(encoding="utf-8")

    # P0-02 & P0-03 policies dropped cleanly
    for dropped_policy in (
        'DROP POLICY IF EXISTS "Students can view active coupons" ON public.coupons',
        'DROP POLICY IF EXISTS "Public verification of issued certificates" ON public.certificates',
        'DROP POLICY IF EXISTS "Public read aptitude questions" ON public.aptitude_questions',
        'DROP POLICY IF EXISTS "Public can view published quiz options" ON public.quiz_options',
        'DROP POLICY IF EXISTS "Public view quiz options" ON public.quiz_options',
        'DROP POLICY IF EXISTS "Public can view published active tech news" ON public.tech_news',
        'DROP POLICY IF EXISTS "Public read published tech news" ON public.tech_news',
        'DROP POLICY IF EXISTS "Public read published visible scholarships" ON public.scholarships',
        'DROP POLICY IF EXISTS "Public read published scholarships" ON public.scholarships',
        'DROP POLICY IF EXISTS "Public read published visible events" ON public.events',
        'DROP POLICY IF EXISTS "Public read published events" ON public.events',
    ):
        assert dropped_policy in sql

    # P0-03 privileged RPC revocations & search_path pinning
    for rpc_sig in (
        "public.record_daily_login(UUID)",
        "public.recalculate_user_level(UUID)",
        "public.sync_past_due_tasks()",
        "public.verify_certificate_public(TEXT)",
    ):
        assert f"REVOKE ALL ON FUNCTION {rpc_sig} FROM PUBLIC, anon, authenticated" in sql
        assert f"GRANT EXECUTE ON FUNCTION {rpc_sig} TO service_role" in sql

    assert "SECURITY DEFINER" in sql
    assert "SET search_path = public, pg_temp" in sql
    assert "WHERE c.verification_id = v_clean_id" in sql
    assert "to_regclass" in sql
    assert "to_regprocedure" in sql

    # Balanced PL/pgSQL dollar-quote blocks
    for tag in ("$migration$", "$sql$", "$fn$"):
        count = sql.count(tag)
        assert count > 0 and count % 2 == 0, f"Unbalanced SQL dollar tag {tag}: {count}"


def test_certificate_verification_works_via_service_role_rpc_and_fallback():
    from backend.services.certificate_service import verify_certificate_public

    mock_sb = MagicMock()
    mock_sb.rpc.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "is_valid": True,
                "certificate_number": "SC-CERT-001",
                "verification_id": "verif-123",
                "student_name": "Test Student",
                "college_name": "Test Institute",
                "course_title": "Systems",
                "score": 95,
                "issued_at": "2026-12-06T00:00:00Z",
                "status": "issued",
                "design_theme": "professional_blue",
                "certificate_background": "",
            }
        ]
    )

    with patch("backend.services.certificate_service.get_supabase", return_value=mock_sb):
        res = verify_certificate_public("  verif-123  ")

    assert res["is_valid"] is True
    assert res["verification_id"] == "verif-123"
    mock_sb.rpc.assert_called_once_with("verify_certificate_public", {"p_verification_id": "verif-123"})

    # Also verify blank ID fails closed without querying DB
    with patch("backend.services.certificate_service.get_supabase", return_value=mock_sb) as mock_get:
        empty_res = verify_certificate_public("   ")
    assert empty_res["is_valid"] is False
    mock_get.assert_not_called()

    # Also verify direct service_role fallback path still works if RPC raises
    fallback_sb = MagicMock()
    fallback_sb.rpc.side_effect = RuntimeError("rpc notice")
    chain = fallback_sb.from_.return_value.select.return_value.eq.return_value.eq.return_value.limit.return_value
    chain.execute.return_value = SimpleNamespace(
        data=[
            {
                "certificate_number": "SC-CERT-002",
                "verification_id": "verif-456",
                "student_name_snapshot": "Test Student",
                "college_name_snapshot": "Test Institute",
                "course_title_snapshot": "Algorithms",
                "score_snapshot": 90,
                "issued_at": "2026-12-06T00:00:00Z",
                "status": "issued",
                "design_theme_snapshot": "modern_gold",
                "certificate_background_snapshot": "",
            }
        ]
    )

    with patch("backend.services.certificate_service.get_supabase", return_value=fallback_sb):
        fb_res = verify_certificate_public("verif-456")

    assert fb_res["is_valid"] is True
    assert fb_res["certificate_number"] == "SC-CERT-002"
    fallback_sb.from_.assert_called_once_with("certificates")

