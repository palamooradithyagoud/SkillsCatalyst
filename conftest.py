"""Root pytest configuration enforcing live-test isolation and offline secret guards."""

import os
import sys
from pathlib import Path
import pytest

_PROD_SUPABASE_REF = "zzjxprhapptjoziwdcro"

# Apply offline defaults at module import time (BEFORE sibling conftest.py or
# backend.config calls dotenv.load_dotenv()) unless --run-live was requested.
if "--run-live" not in sys.argv:
    os.environ.setdefault("SUPABASE_URL", "offline")
    os.environ.setdefault("SUPABASE_SERVICE_KEY", "offline")
    os.environ.setdefault("SUPABASE_ANON_KEY", "offline")
    os.environ.setdefault("REDIS_URL", "offline")
    os.environ.setdefault("NVIDIA_API_KEY", " ")


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption(
        "--run-live",
        action="store_true",
        default=False,
        help="Execute live integration tests (requires ALLOW_LIVE_TESTS=1 against non-production staging).",
    )


def pytest_configure(config: pytest.Config) -> None:
    config.addinivalue_line(
        "markers",
        "live: live integration tests requiring --run-live and ALLOW_LIVE_TESTS=1",
    )
    run_live = bool(config.getoption("--run-live", default=False))
    if not run_live:
        # Populate safe non-empty offline defaults BEFORE backend.config/dotenv runs so
        # local developer .env credentials and live AI endpoints cannot accidentally execute.
        os.environ.setdefault("SUPABASE_URL", "offline")
        os.environ.setdefault("SUPABASE_SERVICE_KEY", "offline")
        os.environ.setdefault("SUPABASE_ANON_KEY", "offline")
        os.environ.setdefault("REDIS_URL", "offline")
        os.environ.setdefault("NVIDIA_API_KEY", " ")


def pytest_ignore_collect(collection_path: Path, config: pytest.Config) -> bool:
    name = collection_path.name
    if name.startswith("test_live_") and collection_path.suffix == ".py":
        run_live = bool(config.getoption("--run-live", default=False))
        allow_live = os.getenv("ALLOW_LIVE_TESTS", "").strip() == "1"
        if not (run_live and allow_live):
            return True

        live_url = os.getenv("SUPABASE_URL", "")
        if _PROD_SUPABASE_REF in live_url and os.getenv("ALLOW_PROD_LIVE_TESTS", "").strip() != "1":
            raise pytest.UsageError(
                f"Blocked test_live_* collection against production Supabase ref '{_PROD_SUPABASE_REF}'. "
                "Point SUPABASE_URL to staging or set ALLOW_PROD_LIVE_TESTS=1 explicitly."
            )
    return False
