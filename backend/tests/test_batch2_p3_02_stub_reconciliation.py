"""Batch 2 (P3-02) regression tests for dashboard roadmaps/charts, HackerRank verification, and admin telemetry."""

import asyncio
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch
import uuid

from backend.routers import admin, dashboard, profile


def _iso_days_ago(days: int) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days)
    return dt.replace(microsecond=0).isoformat().replace("+00:00", "Z")


def test_dashboard_roadmap_progress_weekly_chart_and_readiness():
    user_id = str(uuid.uuid4())
    today_iso = _iso_days_ago(0)
    two_days_ago_iso = _iso_days_ago(2)

    mock_sb = MagicMock()
    queried_tables = []

    def mock_table(table_name):
        queried_tables.append(table_name)
        table = MagicMock()
        select_mock = MagicMock()
        table.select.return_value = select_mock

        if table_name == "saved_playlists":
            select_mock.eq.return_value.execute.return_value = MagicMock(
                data=[{"playlist_id": "pl_py", "video_count": "10 videos"}]
            )
        elif table_name == "video_progress":
            # Handles both _fetch_learning_metrics (.eq().in_().eq()) and _fetch_weekly_activity_timestamps (.eq().eq().gte())
            eq_user = select_mock.eq.return_value
            eq_user.in_.return_value.eq.return_value.execute.return_value = MagicMock(
                count=8,
                data=[{"video_id": f"v_{i}"} for i in range(8)],
            )
            eq_user.eq.return_value.gte.return_value.execute.return_value = MagicMock(
                data=[
                    {"completed_at": today_iso, "updated_at": today_iso},
                    {"completed_at": today_iso, "updated_at": today_iso},
                ]
            )
        elif table_name == "user_aptitude_attempts":
            select_mock.eq.return_value.gte.return_value.execute.return_value = MagicMock(
                data=[{"id": "att_1", "attempted_at": two_days_ago_iso}]
            )
        elif table_name == "question_attempts":
            select_mock.eq.return_value.gte.return_value.execute.return_value = MagicMock(
                data=[{"id": "qa_1", "attempted_at": two_days_ago_iso}]
            )
        elif table_name == "user_coding_profiles":
            select_mock.eq.return_value.execute.return_value = MagicMock(
                data=[{
                    "leetcode_url": "https://leetcode.com/alice",
                    "stats_json": {
                        "leetcode": {
                            "configured": True,
                            "total_solved": 50,
                            "easy_solved": 25,
                            "medium_solved": 20,
                            "hard_solved": 5,
                            "username": "alice",
                            "ranking": 12000,
                        }
                    },
                }]
            )
        elif table_name == "user_academic_profile":
            select_mock.eq.return_value.execute.return_value = MagicMock(
                data=[{"full_name": "Alice Tester"}]
            )
        elif table_name == "user_progress":
            select_mock.eq.return_value.execute.return_value = MagicMock(
                data=[{"success_rate": 90.0, "streak_days": 5, "level": 3, "total_xp": 800, "resume_readiness_score": 82}]
            )
        elif table_name == "resume_scores":
            select_mock.eq.return_value.order.return_value.limit.return_value.execute.return_value = MagicMock(
                data=[{"overall_score": 85, "ats_compatibility_score": 82}]
            )
        elif table_name == "roadmap_progress":
            select_mock.eq.return_value.order.return_value.execute.return_value = MagicMock(
                data=[
                    {
                        "roadmap_id": "python-mastery",
                        "node_id": "1. Introduction",
                        "status": "completed",
                        "completed_at": today_iso,
                    },
                    {
                        "roadmap_id": "python-mastery",
                        "node_id": "2. Strings",
                        "status": "completed",
                        "completed_at": two_days_ago_iso,
                    },
                ]
            )
        return table

    mock_sb.table.side_effect = mock_table

    with patch("backend.routers.dashboard.get_supabase", return_value=mock_sb):
        data = dashboard.get_dashboard_data(user_id=user_id)

    assert "leetcode_progress" not in queried_tables

    rm = data["metrics"]["roadmapProgress"]
    assert rm["has_active_roadmap"] is True
    assert rm["roadmapId"] == "python-mastery"
    assert rm["roadmapName"] == "Python Programming"
    assert rm["count"] == 2
    assert rm["percentage"] == 15
    assert rm["nextTopic"] == "3. Data Structures"
    assert len(rm["roadmaps"]) == 1

    chart = data["practiceOverview"]["chartData"]
    assert len(chart) == 7
    # Today (index -1): 2 watched videos + 1 completed roadmap node = 3
    assert chart[-1]["solved"] == 3
    # 2 days ago (index -3): 1 aptitude attempt + 1 question attempt + 1 roadmap node = 3
    assert chart[-3]["solved"] == 3

    readiness = data["metrics"]["interviewReadiness"]
    assert readiness["isLocked"] is False
    assert readiness["score"] >= 50.0


def test_hackerrank_extractor_verifies_profiles_and_does_not_fabricate_connected():
    # Invalid handle rejected upfront
    bad = asyncio.run(profile._extract_hackerrank("invalid handle!@#"))
    assert bad["configured"] is False
    assert bad["verified"] is False
    assert bad["badge"] == "Invalid Handle"

    # 404 returns configured=False, verified=False, Not Found (never "Connected")
    mock_resp_404 = MagicMock(status_code=404, content=b"")
    mock_client_404 = MagicMock()
    mock_client_404.__aenter__ = AsyncMock(return_value=mock_client_404)
    mock_client_404.__aexit__ = AsyncMock(return_value=False)
    mock_client_404.get = AsyncMock(return_value=mock_resp_404)

    with patch("backend.routers.profile.httpx.AsyncClient", return_value=mock_client_404):
        not_found = asyncio.run(profile._extract_hackerrank("ghost_user_404"))
    assert not_found["configured"] is False
    assert not_found["verified"] is False
    assert not_found["badge"] == "Not Found"

    # 200 profile + badges extracts real HackerRank metrics
    profile_ok = MagicMock(
        status_code=200,
        content=b'{"model": {"username": "ada_hr"}}',
        json=lambda: {"model": {"username": "ada_hr"}},
    )
    badges_ok = MagicMock(
        status_code=200,
        content=b'{"models": [{"stars": 5, "solved": 32}, {"stars": 3, "solved": 14}]}',
        json=lambda: {"models": [{"stars": 5, "solved": 32}, {"stars": 3, "solved": 14}]},
    )
    mock_client_ok = MagicMock()
    mock_client_ok.__aenter__ = AsyncMock(return_value=mock_client_ok)
    mock_client_ok.__aexit__ = AsyncMock(return_value=False)
    mock_client_ok.get = AsyncMock(side_effect=[profile_ok, badges_ok])

    with patch("backend.routers.profile.httpx.AsyncClient", return_value=mock_client_ok):
        verified = asyncio.run(profile._extract_hackerrank("https://www.hackerrank.com/profile/ada_hr"))
    assert verified["configured"] is True
    assert verified["verified"] is True
    assert verified["badges_count"] == 2
    assert verified["total_stars"] == 8
    assert verified["total_solved"] == 46
    assert verified["badge"] == "8★ Badges"

    # Network failure does not forge "Connected"
    mock_client_err = MagicMock()
    mock_client_err.__aenter__ = AsyncMock(return_value=mock_client_err)
    mock_client_err.__aexit__ = AsyncMock(return_value=False)
    mock_client_err.get = AsyncMock(side_effect=RuntimeError("timeout"))

    with patch("backend.routers.profile.httpx.AsyncClient", return_value=mock_client_err):
        offline = asyncio.run(profile._extract_hackerrank("ada_hr"))
    assert offline["verified"] is False
    assert offline["badge"] == "Unverified"


def test_admin_overview_does_not_hardcode_42_community_threads():
    mock_sb = MagicMock()
    mock_sb.from_.return_value.select.return_value.execute.return_value = MagicMock(data=[], count=0)

    with patch("backend.routers.admin.get_supabase", return_value=mock_sb), \
         patch("backend.routers.admin.get_active_events_count", return_value=2), \
         patch("backend.routers.admin.get_active_scholarships_count", return_value=3), \
         patch("backend.routers.admin.get_active_stories_count", return_value=4):
        res = admin.get_admin_overview(
            admin_user={
                "user_id": str(uuid.uuid4()),
                "email": "owner@example.com",
                "role": "owner",
                "is_owner": True,
                "permissions": [],
            }
        )

    assert res["stats"]["cms_modules"]["community_threads"] == 0
