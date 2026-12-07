"""
SkillsCatalyst - Supabase Auth User Cleanup Script
Deletes all registered Auth users ONLY inside non-production environments when
explicit safety guards (--confirm and --target-url) are supplied.
"""

import argparse
import os
import sys
from typing import Optional, Sequence
from urllib.parse import urlparse
from supabase import create_client

ALLOWED_NON_PROD_ENVS = frozenset({"local", "dev", "development", "test", "testing", "staging"})
ENV_VAR_NAMES = ("ENVIRONMENT", "APP_ENV", "ENV", "RAILWAY_ENVIRONMENT", "VERCEL_ENV", "NODE_ENV")


def _normalize_url(raw_url: str) -> str:
    return (raw_url or "").strip().rstrip("/")


def _detect_environment() -> str:
    for var_name in ENV_VAR_NAMES:
        val = (os.environ.get(var_name) or "").strip().lower()
        if val in {"prod", "production"}:
            return val
    for var_name in ENV_VAR_NAMES:
        val = (os.environ.get(var_name) or "").strip().lower()
        if val:
            return val
    return ""


def parse_args(argv: Optional[Sequence[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Safely delete all Supabase Auth users in a non-production environment."
    )
    parser.add_argument(
        "--confirm",
        action="store_true",
        help="Required confirmation flag acknowledging all Auth users in target project will be deleted.",
    )
    parser.add_argument(
        "--target-url",
        default="",
        help="Must match SUPABASE_URL exactly to prevent accidental targeting.",
    )
    return parser.parse_args(argv)


def delete_all_users(argv: Optional[Sequence[str]] = None) -> int:
    args = parse_args(argv)

    if not args.confirm:
        print(
            "ABORTED: Destructive script blocked. Pass --confirm and --target-url=<SUPABASE_URL> "
            "in an explicitly non-production environment."
        )
        return 1

    active_env = _detect_environment()
    if active_env not in ALLOWED_NON_PROD_ENVS:
        print(
            f"ABORTED: Refusing to delete Auth users when environment is '{active_env or 'unset'}'. "
            f"Allowed non-production values: {sorted(ALLOWED_NON_PROD_ENVS)}."
        )
        return 1

    url = _normalize_url(os.environ.get("SUPABASE_URL") or "")
    if not url:
        print("ABORTED: SUPABASE_URL environment variable must be explicitly set (no fallback allowed).")
        return 1

    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        print("ABORTED: SUPABASE_URL must be a valid http(s) URL.")
        return 1

    target_url = _normalize_url(args.target_url)
    if not target_url or target_url != url:
        print(
            "ABORTED: --target-url must be provided and match SUPABASE_URL exactly."
        )
        return 1

    service_key = os.environ.get("SUPABASE_SERVICE_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not service_key:
        print("ABORTED: SUPABASE_SERVICE_KEY (or SUPABASE_SERVICE_ROLE_KEY) is required.")
        return 1

    print(f"Connecting to non-production Supabase Admin API ({parsed.netloc}, env={active_env})...")
    sb = create_client(url, service_key)

    try:
        users = sb.auth.admin.list_users()
        print(f"Found {len(users)} registered auth user(s). Deleting...")

        for u in users:
            uid = u.id
            print(f"Deleting Auth User ID: {uid}...")
            sb.auth.admin.delete_user(uid)

        remaining = sb.auth.admin.list_users()
        print(f"Cleanup complete. Remaining auth users: {len(remaining)}")
        return 0
    except Exception as e:
        print(f"Error executing Auth user cleanup: {e}")
        return 1


if __name__ == "__main__":
    sys.exit(delete_all_users())
