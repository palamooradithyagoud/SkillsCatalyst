"""Batch 1 regression checks for P3-01 repo hygiene and P0-08 container/migration hardening."""

from collections import Counter
from pathlib import Path
import re

ROOT_DIR = Path(__file__).resolve().parents[2]


def test_debug_logs_and_local_sqlite_removed():
    for rel in ("debug.log", "frontend/debug.log", "data/welcome_email_events.db"):
        assert not (ROOT_DIR / rel).exists(), f"Transient artifact should be removed: {rel}"


def test_requirements_pruned_of_unused_packages():
    req_text = (ROOT_DIR / "backend" / "requirements.txt").read_text(encoding="utf-8")
    names = {
        line.split("==")[0].split(">=")[0].split("<=")[0].split("[")[0].strip().lower()
        for line in req_text.splitlines()
        if line.strip() and not line.strip().startswith("#")
    }
    for removed in (
        "google-generativeai",
        "google-api-python-client",
        "google-auth",
        "docx2txt",
        "passlib",
        "gunicorn",
        "brotli",
        "msgpack",
        "pyasn1",
        "python-dateutil",
    ):
        assert removed not in names, f"Unused dependency still in backend/requirements.txt: {removed}"

    for active in ("fastapi", "uvicorn", "supabase", "groq", "phonepe-pg-sdk-python", "pymupdf", "pypdf", "python-docx"):
        assert active in names, f"Missing active dependency in backend/requirements.txt: {active}"


def test_supabase_forward_migrations_and_config_valid():
    assert (ROOT_DIR / "supabase" / "config.toml").exists()
    assert (ROOT_DIR / "supabase" / "MIGRATIONS_README.md").exists()

    drop_sql = ROOT_DIR / "supabase" / "migrations" / "20261210_drop_redundant_indexes.sql"
    assert drop_sql.exists()
    drop_text = drop_sql.read_text(encoding="utf-8")
    assert drop_text.count("DROP INDEX IF EXISTS") >= 20

    # Every new migration from 20261207 onward must have a unique chronological prefix
    modern_prefixes = []
    for path in sorted((ROOT_DIR / "supabase" / "migrations").glob("*.sql")):
        m = re.match(r"^(\d+)_", path.name)
        assert m, f"Migration missing numeric prefix: {path.name}"
        prefix = m.group(1)
        if prefix >= "20261207":
            modern_prefixes.append(prefix)
            sql = path.read_text(encoding="utf-8")
            # Disallow unfiltered UPDATE/DELETE statements in modern migrations
            for stmt in re.findall(r"(?:UPDATE|DELETE\s+FROM)\s+[^;]+;", sql, flags=re.I):
                assert re.search(r"\bWHERE\b", stmt, flags=re.I), f"Unfiltered DML in {path.name}: {stmt[:80]}"

    dups = [k for k, v in Counter(modern_prefixes).items() if v > 1]
    assert not dups, f"Duplicate forward migration prefixes found: {dups}"


def test_dockerfiles_and_deploy_script_hardened():
    for df_name in ("Dockerfile", "Dockerfile.backend", "Dockerfile.frontend"):
        text = (ROOT_DIR / df_name).read_text(encoding="utf-8")
        assert "HEALTHCHECK " in text, f"{df_name} must define HEALTHCHECK"
        assert "USER " in text, f"{df_name} must run as unprivileged USER"

    backend_df = (ROOT_DIR / "Dockerfile.backend").read_text(encoding="utf-8")
    assert "Start with gunicorn" not in backend_df
    assert "${UVICORN_WORKERS:-1}" in backend_df

    deploy_sh = (ROOT_DIR / "deploy.sh").read_text(encoding="utf-8")
    assert "set -euo pipefail" in deploy_sh
    assert ":latest" not in deploy_sh
    assert "IMAGE_TAG" in deploy_sh
    for secret_var in ("SECRET_KEY", "SUPABASE_JWT_SECRET", "METRICS_SECRET_KEY"):
        assert secret_var in deploy_sh
