"""Comprehensive security, privacy, SQL-guard, and functional tests for peer social system."""

from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
import uuid

import pytest
from fastapi import HTTPException

from backend.main import app
from backend.models.social import SocialPrivacyUpdateRequest
from backend.services import social_service
from backend.services.validation_service import RESERVED_USERNAMES

REPO_ROOT = Path(__file__).resolve().parents[2]
SOCIAL_MIGRATION = REPO_ROOT / "supabase" / "migrations" / "20261215_add_social_friends_and_privacy.sql"
SOCIAL_SERVICE_FILE = REPO_ROOT / "backend" / "services" / "social_service.py"

UID_A = str(uuid.UUID("11111111-1111-4111-8111-111111111111"))
UID_B = str(uuid.UUID("22222222-2222-4222-8222-222222222222"))
UID_C = str(uuid.UUID("33333333-3333-4333-8333-333333333333"))


class _FakeTable:
    def __init__(self, db: dict, name: str):
        self._db = db
        self._name = name
        self._op = "select"
        self._cols = ""
        self._eq_filters: dict = {}
        self._in_filters: dict = {}
        self._neq_filters: dict = {}
        self._ilike_filters: list = []
        self._or_filter: str = ""
        self._payload = None

    def select(self, cols: str, **_kwargs):
        self._op = "select"
        self._cols = cols
        return self

    def eq(self, col: str, val):
        self._eq_filters[col] = val
        return self

    def neq(self, col: str, val):
        self._neq_filters[col] = val
        return self

    def in_(self, col: str, vals):
        self._in_filters[col] = set(vals)
        return self

    def ilike(self, col: str, pat: str):
        self._ilike_filters.append((col, pat))
        return self

    def or_(self, expr: str):
        self._or_filter = expr
        return self

    def filter(self, *_args, **_kwargs):
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def insert(self, payload: dict):
        self._op = "insert"
        self._payload = dict(payload)
        return self

    def upsert(self, payload: dict, **_kwargs):
        self._op = "upsert"
        self._payload = dict(payload)
        return self

    def update(self, payload: dict):
        self._op = "update"
        self._payload = dict(payload)
        return self

    def delete(self):
        self._op = "delete"
        return self

    def _matches(self, row: dict) -> bool:
        for col, val in self._eq_filters.items():
            if row.get(col) != val:
                return False
        for col, val in self._neq_filters.items():
            if row.get(col) == val:
                return False
        for col, vals in self._in_filters.items():
            if row.get(col) not in vals:
                return False
        for col, pat in self._ilike_filters:
            needle = pat.replace("%", "").lower()
            if needle not in str(row.get(col) or "").lower():
                return False
        return True

    def execute(self):
        rows = self._db.setdefault(self._name, [])
        if self._op == "select":
            matched = [dict(r) for r in rows if self._matches(r)]
            return SimpleNamespace(data=matched)
        if self._op == "insert":
            if self._name == "user_nudges":
                for existing in rows:
                    if (
                        existing.get("sender_id") == self._payload.get("sender_id")
                        and existing.get("recipient_id") == self._payload.get("recipient_id")
                        and existing.get("nudge_date") == self._payload.get("nudge_date")
                    ):
                        raise RuntimeError("duplicate key value violates unique constraint uq_user_nudges_daily (23505)")
            rows.append(dict(self._payload))
            return SimpleNamespace(data=[dict(self._payload)])
        if self._op == "upsert":
            if self._name == "user_follows":
                for existing in rows:
                    if (
                        existing.get("follower_id") == self._payload.get("follower_id")
                        and existing.get("following_id") == self._payload.get("following_id")
                    ):
                        return SimpleNamespace(data=[dict(existing)])
            rows.append(dict(self._payload))
            return SimpleNamespace(data=[dict(self._payload)])
        if self._op == "update":
            updated = []
            for r in rows:
                if self._matches(r):
                    r.update(self._payload)
                    updated.append(dict(r))
            return SimpleNamespace(data=updated)
        if self._op == "delete":
            remaining = [r for r in rows if not self._matches(r)]
            self._db[self._name] = remaining
            return SimpleNamespace(data=[])
        return SimpleNamespace(data=[])


class _FakeSupabase:
    def __init__(self, db: dict):
        self._db = db

    def table(self, name: str):
        return _FakeTable(self._db, name)


def _seed_db():
    return {
        "profiles": [
            {
                "id": UID_A,
                "username": "deepakreddy",
                "full_name": "Deepak Reddy",
                "email": "private-deepak@example.com",
                "phone": "+919999999999",
                "headline": "Software Engineer",
                "avatar_url": "https://cdn.example.com/a.png",
                "college": "Vignan Institute",
                "city": "Hyderabad",
                "state": "Telangana",
                "country": "India",
                "about": "Full stack builder exploring Java and Cloud.",
                "is_public": True,
                "show_saved_playlists": True,
                "show_coding_stats": True,
                "show_practice_stats": True,
            },
            {
                "id": UID_B,
                "username": "viewer_alex",
                "full_name": "Alex Student",
                "email": "private-alex@example.com",
                "phone": "+918888888888",
                "headline": "CS Undergrad",
                "avatar_url": "",
                "college": "Vignan Institute",
                "city": "Hyderabad",
                "state": "Telangana",
                "country": "India",
                "about": "",
                "is_public": True,
                "show_saved_playlists": True,
                "show_coding_stats": True,
                "show_practice_stats": True,
            },
        ],
        "user_progress": [
            {"user_id": UID_A, "streak_days": 14, "total_xp": 64750, "level": 12, "problems_solved": 85},
        ],
        "dsa_progress": [
            {"user_id": UID_A, "total_solved": 120, "easy_solved": 50, "medium_solved": 55, "hard_solved": 15},
        ],
        "categories": [
            {"id": "cat-apt", "slug": "quantitative-aptitude", "name": "Quantitative Aptitude"},
            {"id": "cat-rsn", "slug": "logical-reasoning", "name": "Logical Reasoning"},
            {"id": "cat-vrb", "slug": "verbal-ability", "name": "Verbal Ability"},
        ],
        "topics": [
            {"id": "top-pct", "category_id": "cat-apt", "slug": "percentages", "name": "Percentages"},
            {"id": "top-bld", "category_id": "cat-rsn", "slug": "blood-relations", "name": "Blood Relations"},
            {"id": "top-grm", "category_id": "cat-vrb", "slug": "grammar", "name": "Grammar"},
        ],
        "user_topic_progress": [
            {"user_id": UID_A, "topic_id": "top-pct", "solved_count": 5},
            {"user_id": UID_A, "topic_id": "top-bld", "solved_count": 3},
            {"user_id": UID_A, "topic_id": "top-grm", "solved_count": 4},
        ],
        "user_aptitude_attempts": [
            {"user_id": UID_A, "topic_id": 1, "question_id": 101, "is_correct": True},
            {"user_id": UID_A, "topic_id": 1, "question_id": 102, "is_correct": True},
            {"user_id": UID_A, "topic_id": 1, "question_id": 102, "is_correct": True},  # Legacy <= user_topic_progress (5)
        ],
        "apt_categories": [],
        "apt_topics": [],
        "user_coding_profiles": [
            {
                "user_id": UID_A,
                "leetcode_url": "https://leetcode.com/u/deepak",
                "github_url": "javascript:alert(1)",  # XSS URI must be stripped
                "stats_json": {
                    "leetcode": {
                        "username": "deepak",
                        "summary": "120 solved",
                        "verified": True,
                        "total_solved": 120,
                        "easy_solved": 50,
                        "medium_solved": 55,
                        "hard_solved": 15,
                    }
                },
            }
        ],
        "saved_playlists": [
            {
                "user_id": UID_A,
                "playlist_id": "PL123",
                "title": "System Design Masterclass",
                "channel": "Tech Channel",
                "description": "Distributed Systems",
                "level": "intermediate",
                "video_count": "24",
                "duration": "6h",
                "playlist_url": "https://youtube.com/playlist?list=PL123",
                "thumbnail": "https://img.youtube.com/vi/abc/hqdefault.jpg",
                "source": "youtube",
                "skill_query": "System Design",
            }
        ],
        "video_progress": [
            {"user_id": UID_A, "playlist_id": "PL123", "watched": True},
            {"user_id": UID_A, "playlist_id": "PL123", "watched": True},
        ],
        "user_skills": [
            {"user_id": UID_A, "skill_name": "Java"},
            {"user_id": UID_A, "skill_name": "Databases"},
            {"user_id": UID_A, "skill_name": "AWS"},
            {"user_id": UID_B, "skill_name": "java"},
            {"user_id": UID_B, "skill_name": "AWS"},
        ],
        "career_preferences": [
            {"user_id": UID_A, "target_roles": ["Backend Engineer"]},
            {"user_id": UID_B, "target_roles": ["Backend Engineer"]},
        ],
        "certifications": [{"id": "c1", "user_id": UID_A}, {"id": "c2", "user_id": UID_A}],
        "achievements": [{"id": "a1", "user_id": UID_A}],
        "projects": [
            {
                "id": "p1",
                "user_id": UID_A,
                "project_name": "MicroCare Cloud",
                "description": "Spring Boot microservices",
                "technologies": ["Java", "AWS"],
                "github_url": "https://github.com/deepak/microcare",
                "live_demo_url": "javascript:alert(2)",
            }
        ],
        "user_follows": [],
        "user_nudges": [],
    }


def test_social_migration_rls_and_service_hygiene_invariants():
    assert SOCIAL_MIGRATION.exists()
    sql = SOCIAL_MIGRATION.read_text(encoding="utf-8")

    for required in (
        "ENABLE ROW LEVEL SECURITY",
        "chk_user_follows_no_self",
        "chk_user_nudges_no_self",
        "uq_user_nudges_daily",
        "is_public",
        "show_saved_playlists",
        "show_coding_stats",
        "show_practice_stats",
    ):
        assert required in sql

    service_src = SOCIAL_SERVICE_FILE.read_text(encoding="utf-8")
    assert '.select("*")' not in service_src and ".select('*')" not in service_src
    assert "friends" in RESERVED_USERNAMES

    social_paths = [getattr(r, "path", "") for r in app.routes if "/api/social" in getattr(r, "path", "")]
    assert len(social_paths) == 8


def test_public_profile_excludes_pii_sanitizes_urls_and_computes_stats():
    db = _seed_db()
    with patch.object(social_service, "get_supabase", return_value=_FakeSupabase(db)):
        detail = social_service.get_public_profile("deepakreddy", viewer_id=UID_B)

    dumped = detail.model_dump()
    assert "email" not in dumped["profile"]
    assert "phone" not in dumped["profile"]
    assert "private-deepak@example.com" not in str(dumped)
    assert detail.is_locked is False
    assert detail.stats.streak_days == 14
    assert detail.stats.total_xp == 64750
    assert detail.stats.badges_count == 3  # 2 certs + 1 achievement
    # 120 LeetCode (50E/55M/15H) + 5 Aptitude + 3 Reasoning + 4 Verbal = 132
    assert detail.solved_breakdown is not None
    assert detail.solved_breakdown.leetcode_total == 120
    assert detail.solved_breakdown.easy_solved == 50
    assert detail.solved_breakdown.medium_solved == 55
    assert detail.solved_breakdown.hard_solved == 15
    assert detail.solved_breakdown.aptitude_solved == 5
    assert detail.solved_breakdown.reasoning_solved == 3
    assert detail.solved_breakdown.verbal_solved == 4
    assert detail.solved_breakdown.total_solved == 132
    assert detail.saved_playlists[0].watched_videos == 2
    # JavaScript URI rejected cleanly while HTTPS GitHub/LeetCode preserved
    lc_item = next(c for c in detail.coding_profiles if c.platform == "leetcode")
    assert lc_item.url == "https://leetcode.com/u/deepak"
    gh_items = [c for c in detail.coding_profiles if c.platform == "github"]
    assert gh_items == []
    assert detail.projects[0].live_demo_url == ""
    assert detail.vibe_match.match_percent > 50
    assert "Java" in detail.vibe_match.shared_skills
    assert "AWS" in detail.vibe_match.shared_skills


def test_private_profile_locks_data_until_mutual_and_honors_granular_flags():
    db = _seed_db()
    db["profiles"][0]["is_public"] = False

    with patch.object(social_service, "get_supabase", return_value=_FakeSupabase(db)):
        # Stranger cannot see private user's stats, bio, playlists, coding, or questions
        locked_view = social_service.get_public_profile(UID_A, viewer_id=UID_B)
        assert locked_view.is_locked is True
        assert locked_view.profile.about == ""
        assert locked_view.stats.streak_days == 0
        assert locked_view.solved_breakdown is None
        assert locked_view.coding_profiles == []
        assert locked_view.saved_playlists == []

        # One-way follow is still locked until mutual!
        db["user_follows"].append({"follower_id": UID_B, "following_id": UID_A})
        one_way = social_service.get_public_profile(UID_A, viewer_id=UID_B)
        assert one_way.is_locked is True

        # Mutual follow unlocks
        db["user_follows"].append({"follower_id": UID_A, "following_id": UID_B})
        mutual_view = social_service.get_public_profile(UID_A, viewer_id=UID_B)
        assert mutual_view.is_locked is False
        assert mutual_view.relationship.is_mutual is True
        assert len(mutual_view.saved_playlists) == 1

    # Granular toggle test while public
    db["profiles"][0]["is_public"] = True
    db["profiles"][0]["show_saved_playlists"] = False
    db["profiles"][0]["show_coding_stats"] = False
    db["profiles"][0]["show_practice_stats"] = False
    with patch.object(social_service, "get_supabase", return_value=_FakeSupabase(db)):
        filtered_view = social_service.get_public_profile("deepakreddy", viewer_id=UID_C)
        assert filtered_view.is_locked is False
        assert filtered_view.saved_playlists == []
        assert filtered_view.coding_profiles == []
        assert filtered_view.solved_breakdown is None
        # Owner viewing own profile always sees their data
        own_view = social_service.get_public_profile("deepakreddy", viewer_id=UID_A)
        assert len(own_view.saved_playlists) == 1
        assert own_view.solved_breakdown is not None


def test_follow_unfollow_nudge_and_privacy_mutations():
    db = _seed_db()
    with patch.object(social_service, "get_supabase", return_value=_FakeSupabase(db)), patch.object(
        social_service, "send_notification"
    ) as mock_notify:
        # Invalid & self guards
        with pytest.raises(HTTPException) as bad_uuid:
            social_service.follow_user(UID_B, "not-a-uuid")
        assert bad_uuid.value.status_code == 400

        with pytest.raises(HTTPException) as self_err:
            social_service.follow_user(UID_B, UID_B)
        assert self_err.value.status_code == 400

        # Cannot nudge unfollowed user
        with pytest.raises(HTTPException) as forbidden_nudge:
            social_service.nudge_friend(UID_B, UID_A)
        assert forbidden_nudge.value.status_code == 403

        # Follow -> notification fired & counts accurate
        res = social_service.follow_user(UID_B, UID_A)
        assert res.is_following is True
        assert res.followers_count == 1
        assert mock_notify.called

        # First nudge succeeds, second same-day nudge handled cleanly
        n1 = social_service.nudge_friend(UID_B, UID_A)
        assert n1.success is True and n1.already_nudged is False
        n2 = social_service.nudge_friend(UID_B, UID_A)
        assert n2.success is False and n2.already_nudged is True

        # Unfollow clears relationship
        unfollow_res = social_service.unfollow_user(UID_B, UID_A)
        assert unfollow_res.is_following is False
        assert unfollow_res.followers_count == 0

        # Privacy settings toggle scoped to caller
        updated_priv = social_service.update_privacy_settings(
            UID_A, SocialPrivacyUpdateRequest(is_public=False, show_saved_playlists=False)
        )
        assert updated_priv.is_public is False
        assert updated_priv.show_saved_playlists is False
        assert db["profiles"][0]["is_public"] is False
        assert db["profiles"][1]["is_public"] is True


def test_display_handle_fallback_when_username_missing():
    """Accounts without a claimed username still expose a deterministic non-PII handle."""
    db = {
        "profiles": [
            {
                "id": UID_C,
                "username": None,
                "full_name": "Palamoor Adithya Goud",
                "headline": "",
                "avatar_url": "",
                "college": "",
                "city": "",
                "state": "",
                "country": "",
                "about": "",
                "email": "secret_user@example.com",
                "is_public": True,
                "show_saved_playlists": True,
                "show_coding_stats": True,
                "show_practice_stats": True,
            }
        ],
        "user_follows": [],
        "user_progress": [],
        "dsa_progress": [],
        "user_coding_profiles": [],
        "user_saved_playlists": [],
        "user_video_progress": [],
        "user_skills": [],
        "user_projects": [],
        "user_nudges": [],
    }
    fake_sb = _FakeSupabase(db)
    with patch.object(social_service, "get_supabase", return_value=fake_sb):
        prof = social_service.get_public_profile(UID_C, viewer_id=None)
        assert prof.profile.username is None
        assert prof.profile.handle == "palamoor_adithya_goud"
        assert "secret_user" not in prof.profile.handle

        reserved = social_service.derive_display_handle(None, "Admin", UID_C)
        assert reserved.startswith("learner_")
