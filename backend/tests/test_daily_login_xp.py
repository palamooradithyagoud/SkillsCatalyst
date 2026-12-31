"""Regression tests for daily login +10 XP rewards across backend RPCs and migration SQL."""

from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from backend.routers.auth import (
    DAILY_LOGIN_XP,
    STREAK_FREEZE_COST,
    SyncStreakRequest,
    purchase_streak_freeze_endpoint,
    sync_daily_streak_endpoint,
)
from backend.services.streak_service import (
    evaluate_streak_reminder_state,
    get_ist_today,
    resolve_effective_streak,
)

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
DAILY_XP_MIGRATION = REPO_ROOT / "supabase" / "migrations" / "20261216_daily_login_xp.sql"
FRESH_XP_RESET_MIGRATION = REPO_ROOT / "supabase" / "migrations" / "20261217_reset_xp_fresh_start.sql"
STREAK_HARDENING_MIGRATION = REPO_ROOT / "supabase" / "migrations" / "20261231_streak_system_hardening.sql"


def _make_select_table_mock(rows):
    """Creates a minimal Supabase table chain returning `rows` on select().limit(1).execute()."""
    tbl = MagicMock()
    tbl.select.return_value.eq.return_value.limit.return_value.execute.return_value = SimpleNamespace(
        data=rows
    )
    return tbl


def test_daily_login_xp_migration_defines_idempotent_10xp_guards():
    assert DAILY_XP_MIGRATION.exists(), "20261216_daily_login_xp.sql migration must exist"
    sql = DAILY_XP_MIGRATION.read_text(encoding="utf-8")

    assert "daily_login_xp" in sql
    assert "last_login_xp_date" in sql
    assert "c_daily_xp CONSTANT INTEGER := 10;" in sql
    assert "v_last_xp_date IS DISTINCT FROM v_today" in sql
    assert "COALESCE(daily_login_xp, 0)" in sql
    assert "protect_user_progress_privileged_fields" in sql
    for rpc_sig in ("public.record_daily_login(UUID)", "public.recalculate_user_level(UUID)"):
        assert f"REVOKE ALL ON FUNCTION {rpc_sig} FROM PUBLIC, anon, authenticated" in sql
        assert f"GRANT EXECUTE ON FUNCTION {rpc_sig} TO service_role" in sql


def test_sync_streak_uses_upgraded_rpc_10xp_payload_directly():
    uid = "77777777-7777-4777-8777-777777777777"
    today_iso = get_ist_today().isoformat()
    mock_sb = MagicMock()
    mock_sb.rpc.return_value.execute.return_value = SimpleNamespace(
        data={
            "user_id": uid,
            "streak_days": 3,
            "last_login_date": today_iso,
            "xp_awarded": 10,
            "daily_login_xp": 30,
            "total_xp": 80,
            "level": 0,
        }
    )

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=False),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res["success"] is True
    assert res["streak_days"] == 3
    assert res["xp_awarded"] == 10
    assert res["total_xp"] == 80
    assert res["level"] == 0


def test_sync_streak_legacy_rpc_awards_10xp_once_per_day_and_is_idempotent():
    uid = "88888888-8888-4888-8888-888888888888"
    ist_today = get_ist_today()
    today_iso = ist_today.isoformat()
    yesterday_iso = (ist_today - timedelta(days=1)).isoformat()

    # Scenario 1: Returning user logged in yesterday (total_xp=10 -> +10 = 20)
    state = {"streak_days": 1, "last_login_date": yesterday_iso, "total_xp": 10, "level": 0}
    mock_sb = MagicMock()

    def _rpc_legacy(fn_name, params):
        m = MagicMock()
        if fn_name == "record_daily_login":
            state["streak_days"] = 2
            state["last_login_date"] = today_iso
            m.execute.return_value = SimpleNamespace(
                data={"user_id": uid, "streak_days": 2, "last_login_date": today_iso}
            )
        return m

    def _table_side_effect(tbl_name):
        assert tbl_name == "user_progress"
        tbl = MagicMock()
        tbl.select.return_value.eq.return_value.limit.return_value.execute.side_effect = (
            lambda: SimpleNamespace(data=[dict(state)])
        )

        def _update(payload):
            upd = MagicMock()

            def _eq_uid(_col, _val):
                eq2 = MagicMock()

                def _eq_xp(_col2, expected_xp):
                    ex = MagicMock()
                    if state["total_xp"] == expected_xp:
                        state["total_xp"] = payload["total_xp"]
                        state["level"] = payload["level"]
                        ex.execute.return_value = SimpleNamespace(data=[dict(state)])
                    else:
                        ex.execute.return_value = SimpleNamespace(data=[])
                    return ex

                eq2.eq.side_effect = _eq_xp
                return eq2

            upd.eq.side_effect = _eq_uid
            return upd

        tbl.update.side_effect = _update
        return tbl

    mock_sb.rpc.side_effect = _rpc_legacy
    mock_sb.table.side_effect = _table_side_effect

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        first = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=False),
            current_user={"user_id": uid, "role": "student"},
        )
        second = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=False),
            current_user={"user_id": uid, "role": "student"},
        )

    assert first["streak_days"] == 2
    assert first["xp_awarded"] == DAILY_LOGIN_XP == 10
    assert first["total_xp"] == 20
    assert second["xp_awarded"] == 0
    assert second["total_xp"] == 20


def test_sync_streak_legacy_recalc_preserves_daily_login_xp():
    uid = "99999999-9999-4999-8999-999999999999"
    today_iso = get_ist_today().isoformat()
    state = {"streak_days": 1, "last_login_date": today_iso, "total_xp": 0, "level": 0}
    mock_sb = MagicMock()

    def _rpc_legacy(fn_name, params):
        m = MagicMock()
        if fn_name == "record_daily_login":
            m.execute.return_value = SimpleNamespace(
                data={"user_id": uid, "streak_days": 1, "last_login_date": today_iso}
            )
        elif fn_name == "recalculate_user_level":
            # Legacy SQL recalculate_user_level returns 0 without daily_login_xp key
            m.execute.return_value = SimpleNamespace(data={"total_xp": 0, "level": 0})
        return m

    def _table_side_effect(tbl_name):
        tbl = MagicMock()
        tbl.select.return_value.eq.return_value.limit.return_value.execute.side_effect = (
            lambda: SimpleNamespace(data=[dict(state)])
        )

        def _update(payload):
            upd = MagicMock()

            def _eq_uid(_col, _val):
                eq2 = MagicMock()

                def _eq_xp(_col2, expected_xp):
                    ex = MagicMock()
                    if state["total_xp"] == expected_xp:
                        state["total_xp"] = payload["total_xp"]
                        state["level"] = payload["level"]
                        ex.execute.return_value = SimpleNamespace(data=[dict(state)])
                    else:
                        ex.execute.return_value = SimpleNamespace(data=[])
                    return ex

                eq2.eq.side_effect = _eq_xp
                eq2.execute.side_effect = lambda: (
                    state.update({"total_xp": payload["total_xp"], "level": payload["level"]})
                    or SimpleNamespace(data=[dict(state)])
                )
                return eq2

            upd.eq.side_effect = _eq_uid
            return upd

        tbl.update.side_effect = _update
        return tbl

    mock_sb.rpc.side_effect = _rpc_legacy
    mock_sb.table.side_effect = _table_side_effect

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=True),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res["xp_awarded"] == 10
    assert res["total_xp"] == 10
    assert state["total_xp"] == 10


def test_sync_streak_ignores_none_total_xp_in_partial_recalc_response():
    uid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    today_iso = get_ist_today().isoformat()
    mock_sb = MagicMock()

    def _rpc_partial(fn_name, _params):
        m = MagicMock()
        if fn_name == "record_daily_login":
            m.execute.return_value = SimpleNamespace(
                data={
                    "user_id": uid,
                    "streak_days": 2,
                    "last_login_date": today_iso,
                    "xp_awarded": 10,
                    "total_xp": 20,
                    "level": 0,
                }
            )
        elif fn_name == "recalculate_user_level":
            m.execute.return_value = SimpleNamespace(data={"level": 1})
        return m

    mock_sb.rpc.side_effect = _rpc_partial

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=True),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res["total_xp"] == 20
    assert res["level"] == 1


def test_fresh_xp_reset_migration_and_legacy_11675_recalc_blocked():
    assert FRESH_XP_RESET_MIGRATION.exists(), "20261217_reset_xp_fresh_start.sql must exist"
    reset_sql = FRESH_XP_RESET_MIGRATION.read_text(encoding="utf-8")
    assert "SET total_xp = 0" in reset_sql
    assert "'xp_model', 'fresh_v2'" in reset_sql

    uid = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
    today_iso = get_ist_today().isoformat()
    state = {"streak_days": 2, "last_login_date": today_iso, "total_xp": 0, "level": 0}
    mock_sb = MagicMock()

    def _rpc_legacy_backfill(fn_name, _params):
        m = MagicMock()
        if fn_name == "record_daily_login":
            m.execute.return_value = SimpleNamespace(
                data={"user_id": uid, "streak_days": 2, "last_login_date": today_iso}
            )
        elif fn_name == "recalculate_user_level":
            # Simulate old Postgres RPC returning legacy 11,675 XP without xp_model
            m.execute.return_value = SimpleNamespace(data={"total_xp": 11675, "level": 116})
        return m

    def _table_side_effect(_tbl_name):
        tbl = MagicMock()
        tbl.select.return_value.eq.return_value.limit.return_value.execute.side_effect = (
            lambda: SimpleNamespace(data=[dict(state)])
        )

        def _update(payload):
            upd = MagicMock()

            def _eq_uid(_col, _val):
                eq2 = MagicMock()

                def _eq_xp(_col2, expected_xp):
                    ex = MagicMock()
                    if state["total_xp"] == expected_xp:
                        state["total_xp"] = payload["total_xp"]
                        state["level"] = payload["level"]
                        ex.execute.return_value = SimpleNamespace(data=[dict(state)])
                    else:
                        ex.execute.return_value = SimpleNamespace(data=[])
                    return ex

                eq2.eq.side_effect = _eq_xp
                eq2.execute.side_effect = lambda: (
                    state.update({"total_xp": payload["total_xp"], "level": payload["level"]})
                    or SimpleNamespace(data=[dict(state)])
                )
                return eq2

            upd.eq.side_effect = _eq_uid
            return upd

        tbl.update.side_effect = _update
        return tbl

    mock_sb.rpc.side_effect = _rpc_legacy_backfill
    mock_sb.table.side_effect = _table_side_effect

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=True),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res["xp_awarded"] == 10
    assert res["total_xp"] == 10
    assert res["level"] == 0
    assert state["total_xp"] == 10


def test_resolve_effective_streak_expires_stale_streaks_and_keeps_mock_compat():
    today_d = get_ist_today()
    yesterday_iso = (today_d - timedelta(days=1)).isoformat()
    two_days_ago_iso = (today_d - timedelta(days=2)).isoformat()
    five_days_ago_iso = (today_d - timedelta(days=5)).isoformat()

    # Logged in yesterday -> active
    assert resolve_effective_streak(6, yesterday_iso, today=today_d) == 6
    # Missed 1 day without freeze -> expired (0)
    assert resolve_effective_streak(6, two_days_ago_iso, streak_freezes=0, today=today_d) == 0
    # Missed 1 day WITH active freeze -> protected!
    assert resolve_effective_streak(6, two_days_ago_iso, streak_freezes=1, today=today_d) == 6
    # Missed 4 days even with freeze -> expired (0)
    assert resolve_effective_streak(6, five_days_ago_iso, streak_freezes=3, today=today_d) == 0
    # Mock row without last_login_date -> preserved cleanly
    assert resolve_effective_streak(4, None, today=today_d) == 4


def test_streak_reminder_evaluation_skips_expired_and_freeze_protected():
    today_d = get_ist_today()
    assert evaluate_streak_reminder_state(
        5, (today_d - timedelta(days=1)).isoformat(), today=today_d
    ) == "at_risk"
    # 2 days ago without freeze -> expired, do not notify
    assert evaluate_streak_reminder_state(
        5, (today_d - timedelta(days=2)).isoformat(), streak_freezes=0, today=today_d
    ) == "expired"
    # 2 days ago WITH freeze -> freeze_protected (do not spam at-risk alert)
    assert evaluate_streak_reminder_state(
        5, (today_d - timedelta(days=2)).isoformat(), streak_freezes=1, today=today_d
    ) == "freeze_protected"


def test_utc_to_ist_lag_and_freeze_protection_in_fallback_sync():
    uid = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
    ist_today = get_ist_today()
    today_iso = ist_today.isoformat()
    yesterday_iso = (ist_today - timedelta(days=1)).isoformat()
    two_days_ago_iso = (ist_today - timedelta(days=2)).isoformat()

    # Case A: Legacy RPC ran on UTC yesterday while IST is already today -> reconciles to today
    state_lag = {
        "streak_days": 4,
        "last_login_date": yesterday_iso,
        "total_xp": 40,
        "daily_login_xp": 40,
        "last_login_xp_date": yesterday_iso,
        "level": 0,
        "diamonds": 6,
        "streak_freezes": 1,
        "active_dates": [two_days_ago_iso, yesterday_iso],
    }
    mock_sb = MagicMock()
    mock_sb.rpc.return_value.execute.return_value = SimpleNamespace(
        data={
            "user_id": uid,
            "streak_days": 4,
            "last_login_date": yesterday_iso,
            "xp_awarded": 10,
            "total_xp": 50,
            "level": 0,
        }
    )

    def _tbl_lag(_name):
        tbl = MagicMock()
        tbl.select.return_value.eq.return_value.limit.return_value.execute.side_effect = (
            lambda: SimpleNamespace(data=[dict(state_lag)])
        )

        def _update(payload):
            upd = MagicMock()

            def _eq(_col, _val):
                ex = MagicMock()
                ex.eq.side_effect = lambda _c2, _v2: ex
                ex.execute.side_effect = lambda: (
                    state_lag.update(payload) or SimpleNamespace(data=[dict(state_lag)])
                )
                return ex

            upd.eq.side_effect = _eq
            return upd

        tbl.update.side_effect = _update
        return tbl

    mock_sb.table.side_effect = _tbl_lag

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=False),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res["last_login_date"] == today_iso
    assert res["streak_days"] == 5

    # Case B: Missing RPC triggers Python fallback; 1 missed day + 1 freeze protects streak (4 -> 5, non-milestone)
    state_freeze = {
        "streak_days": 4,
        "last_login_date": two_days_ago_iso,
        "total_xp": 80,
        "daily_login_xp": 40,
        "last_login_xp_date": two_days_ago_iso,
        "level": 0,
        "diamonds": 10,
        "streak_freezes": 1,
        "last_freeze_date": None,
        "active_dates": [],
    }
    mock_sb_fallback = MagicMock()
    mock_sb_fallback.rpc.return_value.execute.side_effect = RuntimeError("rpc missing")

    def _tbl_freeze(_name):
        tbl = MagicMock()
        tbl.select.return_value.eq.return_value.limit.return_value.execute.side_effect = (
            lambda: SimpleNamespace(data=[dict(state_freeze)])
        )

        def _update(payload):
            upd = MagicMock()

            def _eq(_col, _val):
                ex = MagicMock()
                ex.eq.side_effect = lambda _c2, _v2: ex
                ex.execute.side_effect = lambda: (
                    state_freeze.update(payload) or SimpleNamespace(data=[dict(state_freeze)])
                )
                return ex

            upd.eq.side_effect = _eq
            return upd

        tbl.update.side_effect = _update
        return tbl

    mock_sb_fallback.table.side_effect = _tbl_freeze

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb_fallback):
        res_freeze = sync_daily_streak_endpoint(
            payload=SyncStreakRequest(sync_level=False),
            current_user={"user_id": uid, "role": "student"},
        )

    assert res_freeze["streak_days"] == 5
    assert res_freeze["streak_freeze_used"] is True
    assert res_freeze["streak_freezes"] == 0
    assert res_freeze["diamonds_awarded"] == 2
    assert res_freeze["diamonds"] == 12


def test_purchase_streak_freeze_endpoint_spends_diamonds_and_enforces_cap():
    uid = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
    mock_sb = MagicMock()
    mock_sb.rpc.return_value.execute.return_value = SimpleNamespace(
        data={
            "success": True,
            "purchased": True,
            "message": "Streak Freeze equipped!",
            "diamonds": 5,
            "streak_freezes": 2,
        }
    )

    with patch("backend.routers.auth.get_supabase", return_value=mock_sb):
        res = purchase_streak_freeze_endpoint(current_user={"user_id": uid, "role": "student"})

    assert res["success"] is True
    assert res["purchased"] is True
    assert res["diamonds"] == 5
    assert res["streak_freezes"] == 2
    assert STREAK_FREEZE_COST == 20


def test_streak_hardening_migration_defines_ist_freezes_and_diamonds():
    assert STREAK_HARDENING_MIGRATION.exists(), "20261231_streak_system_hardening.sql must exist"
    sql = STREAK_HARDENING_MIGRATION.read_text(encoding="utf-8")
    assert "Asia/Kolkata" in sql
    assert "streak_freezes" in sql
    assert "diamonds" in sql
    assert "active_dates" in sql
    assert "public.purchase_streak_freeze(UUID)" in sql
    assert "GRANT EXECUTE ON FUNCTION public.purchase_streak_freeze(UUID) TO service_role" in sql
