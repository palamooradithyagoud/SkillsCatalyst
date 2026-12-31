"""
backend/services/streak_service.py
Canonical timezone (Asia/Kolkata), effective streak expiration checks,
milestone/diamond constants, and schema-resilient user_progress helpers.
"""

from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

CANONICAL_TIMEZONE = "Asia/Kolkata"
DAILY_LOGIN_XP = 10
DAILY_LOGIN_DIAMONDS = 2
XP_PER_LEVEL = 100
STREAK_FREEZE_COST = 20
MAX_STREAK_FREEZES = 3
MILESTONE_DIAMOND_BONUS: Dict[int, int] = {
    7: 15,
    14: 25,
    30: 50,
    50: 75,
    100: 150,
}

USER_PROGRESS_EXTENDED_COLS = (
    "user_id, streak_days, last_login_date, daily_login_xp, last_login_xp_date, "
    "total_xp, level, problems_solved, success_rate, resume_readiness_score, "
    "diamonds, streak_freezes, last_freeze_date, active_dates"
)
USER_PROGRESS_BASE_COLS = (
    "user_id, streak_days, last_login_date, total_xp, level, "
    "problems_solved, success_rate, resume_readiness_score"
)


def get_ist_today() -> date:
    """Returns today's calendar date in canonical IST (Asia/Kolkata)."""
    return datetime.now(ZoneInfo(CANONICAL_TIMEZONE)).date()


def get_ist_date_str() -> str:
    """Returns today's YYYY-MM-DD date string in canonical IST (Asia/Kolkata)."""
    return get_ist_today().isoformat()


def parse_calendar_date(raw_val: Any) -> Optional[date]:
    """Parses a YYYY-MM-DD or ISO-8601 timestamp string into a calendar date."""
    if raw_val is None:
        return None
    if isinstance(raw_val, datetime):
        return raw_val.date()
    if isinstance(raw_val, date):
        return raw_val
    text = str(raw_val).strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text[:10])
    except Exception:
        return None


def resolve_effective_streak(
    streak_days: Any,
    last_login_date: Any,
    streak_freezes: Any = 0,
    last_freeze_date: Any = None,
    today: Optional[date] = None,
) -> int:
    """
    Returns the active streak count, expiring stale streaks cleanly once a user
    misses more than 1 day (or >2 days if an unused Streak Freeze bridges 1 missed day).
    Preserves legacy rows/mocks where last_login_date is omitted/null.
    """
    raw = max(0, int(streak_days or 0))
    if raw == 0:
        return 0
    last_date = parse_calendar_date(last_login_date)
    if last_date is None:
        return raw

    ref_today = today or get_ist_today()
    yesterday = ref_today - timedelta(days=1)
    if last_date >= yesterday:
        return raw

    two_days_ago = ref_today - timedelta(days=2)
    freeze_date = parse_calendar_date(last_freeze_date)
    freezes = max(0, int(streak_freezes or 0))
    if last_date == two_days_ago and (freezes > 0 or freeze_date == yesterday):
        return raw

    return 0


def evaluate_streak_reminder_state(
    streak_days: Any,
    last_login_date: Any,
    streak_freezes: Any = 0,
    last_freeze_date: Any = None,
    today: Optional[date] = None,
) -> str:
    """
    Classifies a learner's streak for notification scheduling:
    - 'completed_today': already checked in today
    - 'at_risk': checked in yesterday, needs action today to keep streak
    - 'freeze_protected': missed yesterday, has freeze ready to bridge today
    - 'expired': inactive >= 2 days without freeze protection (do not notify)
    """
    raw = max(0, int(streak_days or 0))
    if raw <= 0:
        return "expired"

    ref_today = today or get_ist_today()
    last_date = parse_calendar_date(last_login_date)
    if last_date is None:
        return "expired"

    if last_date >= ref_today:
        return "completed_today"

    yesterday = ref_today - timedelta(days=1)
    if last_date == yesterday:
        return "at_risk"

    two_days_ago = ref_today - timedelta(days=2)
    freeze_date = parse_calendar_date(last_freeze_date)
    freezes = max(0, int(streak_freezes or 0))
    if last_date == two_days_ago and freezes > 0 and freeze_date != yesterday:
        return "freeze_protected"

    return "expired"


def normalize_active_dates(raw_dates: Any, fallback_date: Optional[str] = None) -> List[str]:
    """Normalizes Postgres DATE[] or ISO string list into sorted descending YYYY-MM-DD strings."""
    cleaned: List[str] = []
    seen = set()
    items = raw_dates if isinstance(raw_dates, list) else []
    for item in items:
        parsed = parse_calendar_date(item)
        if parsed:
            iso = parsed.isoformat()
            if iso not in seen:
                seen.add(iso)
                cleaned.append(iso)

    if not cleaned and fallback_date:
        parsed_fb = parse_calendar_date(fallback_date)
        if parsed_fb:
            cleaned.append(parsed_fb.isoformat())

    cleaned.sort(reverse=True)
    return cleaned[:60]


def is_missing_schema_column_error(err: Exception) -> bool:
    """Detects PostgREST/Postgres missing-column errors so pre-migration schemas stay safe."""
    msg = str(err).lower()
    return any(
        token in msg
        for token in (
            "pgrst204",
            "42703",
            "42883",
            "could not find",
            "does not exist",
            "schema cache",
        )
    )


def read_user_progress_row(sb: Any, user_id: str) -> Optional[Dict[str, Any]]:
    """Reads single user_progress row safely across extended, base, and mocked schemas."""
    if not sb or not user_id:
        return None
    for cols in (USER_PROGRESS_EXTENDED_COLS, USER_PROGRESS_BASE_COLS):
        try:
            res = (
                sb.table("user_progress")
                .select(cols)
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )
            rows = getattr(res, "data", None)
            if isinstance(rows, list) and rows and isinstance(rows[0], dict):
                return rows[0]
            return None
        except Exception as err:
            if cols == USER_PROGRESS_EXTENDED_COLS and is_missing_schema_column_error(err):
                continue
            return None
    return None
