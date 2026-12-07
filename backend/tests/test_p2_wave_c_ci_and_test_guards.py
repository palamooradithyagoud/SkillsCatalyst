"""Regression checks for Wave C pytest live-isolation and CI guardrails."""

import importlib.util
from pathlib import Path
import pytest

_ROOT_CONFTEST_PATH = Path(__file__).resolve().parents[2] / "conftest.py"
_SPEC = importlib.util.spec_from_file_location("root_conftest_under_test", _ROOT_CONFTEST_PATH)
assert _SPEC and _SPEC.loader
root_conftest = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(root_conftest)


class _DummyConfig:
    def __init__(self, run_live: bool = False):
        self._run_live = run_live

    def getoption(self, name: str, default=None):
        if name == "--run-live":
            return self._run_live
        return default


def test_pytest_ignore_collect_skips_live_tests_by_default():
    cfg = _DummyConfig(run_live=False)
    live_path = Path("tests/test_live_supabase_integration.py")
    unit_path = Path("backend/tests/test_p0_security_and_packaging_guards.py")

    assert root_conftest.pytest_ignore_collect(live_path, cfg) is True
    assert root_conftest.pytest_ignore_collect(unit_path, cfg) is False


def test_pytest_ignore_collect_requires_allow_live_env_var(monkeypatch):
    cfg = _DummyConfig(run_live=True)
    monkeypatch.delenv("ALLOW_LIVE_TESTS", raising=False)
    live_path = Path("tests/test_live_course_supabase.py")

    assert root_conftest.pytest_ignore_collect(live_path, cfg) is True


def test_pytest_ignore_collect_blocks_production_supabase_ref(monkeypatch):
    cfg = _DummyConfig(run_live=True)
    monkeypatch.setenv("ALLOW_LIVE_TESTS", "1")
    monkeypatch.setenv("SUPABASE_URL", "https://zzjxprhapptjoziwdcro.supabase.co")
    monkeypatch.delenv("ALLOW_PROD_LIVE_TESTS", raising=False)
    live_path = Path("tests/test_live_supabase_integration.py")

    with pytest.raises(pytest.UsageError, match="zzjxprhapptjoziwdcro"):
        root_conftest.pytest_ignore_collect(live_path, cfg)


def test_pytest_ignore_collect_allows_staging_when_opted_in(monkeypatch):
    cfg = _DummyConfig(run_live=True)
    monkeypatch.setenv("ALLOW_LIVE_TESTS", "1")
    monkeypatch.setenv("SUPABASE_URL", "https://staging-db.supabase.co")
    live_path = Path("tests/test_live_supabase_integration.py")

    assert root_conftest.pytest_ignore_collect(live_path, cfg) is False


def test_github_actions_ci_workflow_enforces_all_gates():
    ci_path = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "ci.yml"
    assert ci_path.exists(), "Expected .github/workflows/ci.yml CI workflow to exist"
    content = ci_path.read_text(encoding="utf-8")
    for gate in (
        "pip check",
        "pytest backend/tests",
        "npx tsc --noEmit",
        "npm run lint",
        "npm test",
        "npx next build --webpack",
    ):
        assert gate in content, f"Missing CI gate '{gate}' in .github/workflows/ci.yml"

