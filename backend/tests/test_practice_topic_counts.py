from types import SimpleNamespace
from unittest.mock import patch

from backend.routers import practice


class _MockQuery:
    def __init__(self, rows):
        self._rows = rows

    def select(self, *_args, **_kwargs):
        return self

    def eq(self, *_args, **_kwargs):
        return self

    def range(self, *_args, **_kwargs):
        return self

    def execute(self):
        return SimpleNamespace(data=self._rows)


class _MockSupabase:
    def __init__(self, rows):
        self._rows = rows

    def table(self, name):
        assert name == "topics"
        return _MockQuery(self._rows)


def test_aptitude_topic_counts_route_registered_before_slug_route():
    paths = [getattr(r, "path", "") for r in practice.router.routes]
    counts_idx = next(i for i, p in enumerate(paths) if p.endswith("/aptitude-topic-counts"))
    slug_idx = next(i for i, p in enumerate(paths) if p.endswith("/aptitude/{topic_slug}"))
    assert counts_idx < slug_idx


def test_aptitude_topic_counts_returns_counts_map():
    rows = [
        {"id": "t1", "name": "Percentages", "questions": [{"count": 55}]},
        {"id": "t2", "name": "Profit & Loss", "questions": [{"count": 32}]},
        {"id": "t3", "name": "Empty Topic", "questions": []},
    ]
    with patch("backend.routers.practice.get_supabase", return_value=_MockSupabase(rows)):
        body = practice.get_aptitude_topic_counts()

    assert body["counts"] == {
        "Percentages": 55,
        "Profit & Loss": 32,
        "Empty Topic": 0,
    }
    assert body["by_topic_id"] == {
        "t1": 55,
        "t2": 32,
        "t3": 0,
    }


def test_aptitude_topic_counts_offline_safe_fallback():
    with patch("backend.routers.practice.get_supabase", side_effect=RuntimeError("offline")):
        body = practice.get_aptitude_topic_counts()

    assert body == {"counts": {}, "by_topic_id": {}}
