"""
backend/routers/auth.py
Production-grade Welcome Email API for SkillsCatalyst.

Guarantees:
- Exactly-one welcome email per user using durable database table welcome_email_events.
- Zero welcome emails for existing user logins.
- Distributed concurrency locking via Upstash Redis (with safe database-level fallback).
- Processing leases (processing_until = now + 5 min) to prevent deadlocks on worker crash.
- Provider idempotency header (X-Entity-Ref-ID).
- Full retryability with exponential backoff on Resend/network failures.
- Strict authentication validation: derives user_id & email from Supabase Bearer token.
"""

import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, Tuple
from fastapi import APIRouter, BackgroundTasks, HTTPException, status, Depends
from pydantic import BaseModel, Field

from backend.services.email_service import send_welcome_email
from backend.services.cache_service import get_redis_client
from backend.services.supabase_service import get_supabase
from backend.services.auth_service import require_authenticated_user, is_valid_uuid
from backend.services.rate_limiter import enforce_rate_limit, RATE_LIMIT_AUTH_RPM
from backend.services.welcome_email_store import (
    get_welcome_email_event,
    create_welcome_email_event,
    claim_welcome_email_job,
    mark_welcome_email_sent,
    mark_welcome_email_failed,
)

logger = logging.getLogger("skillscatalyst.welcome_email")

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Backoff intervals per attempt (in seconds)
_BACKOFF_SECONDS = {
    1: 0,
    2: 10,
    3: 30,
    4: 60,
    5: 120,
}
_MAX_ATTEMPTS = 5
_PROCESSING_LEASE_SECONDS = 300  # 5 minutes


class WelcomeEmailRequest(BaseModel):
    is_signup: bool = Field(default=False, description="True only during genuine new user registration flow")
    full_name: Optional[str] = Field(default=None, max_length=255)


def _is_backoff_ready(event: dict) -> bool:
    """Checks whether sufficient time has elapsed since last failure according to backoff policy."""
    attempts = event.get("attempts") or 0
    delay_sec = _BACKOFF_SECONDS.get(attempts, 120)
    updated_at_str = event.get("updated_at")
    if not updated_at_str:
        return True

    try:
        updated_at = datetime.fromisoformat(updated_at_str.replace("Z", "+00:00"))
        return datetime.now(timezone.utc) >= (updated_at + timedelta(seconds=delay_sec))
    except Exception:
        return True


def _process_welcome_email_job(user_id: str, email: str, full_name: Optional[str]):
    """Background worker that executes the external email send and updates durable state."""
    clean_user_id = str(user_id).strip()
    clean_email = str(email).strip().lower()

    try:
        logger.info(f"welcome_email_processing: executing send for user_id={clean_user_id}")
        res = send_welcome_email(to=clean_email, full_name=full_name, user_id=clean_user_id)

        if res.get("success") and res.get("id"):
            msg_id = res.get("id")
            mark_welcome_email_sent(user_id=clean_user_id, resend_id=msg_id)
            logger.info(f"welcome_email_sent: successfully completed for user_id={clean_user_id} resend_id={msg_id}")
        else:
            err_msg = res.get("error") or "Email provider rejected send without message ID"
            mark_welcome_email_failed(user_id=clean_user_id, error_message=err_msg)
            logger.warning(f"welcome_email_failed: user_id={clean_user_id} error={err_msg}")
    except Exception as exc:
        err_str = str(exc)
        mark_welcome_email_failed(user_id=clean_user_id, error_message=err_str)
        logger.error(f"welcome_email_failed: unhandled exception for user_id={clean_user_id}: {err_str}")
    finally:
        # Release short-lived Redis lock
        r = get_redis_client()
        if r:
            try:
                r.delete(f"welcome_email_lock:{clean_user_id}")
            except Exception:
                pass


@router.post(
    "/welcome-email",
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=RATE_LIMIT_AUTH_RPM))],
)
def trigger_welcome_email(
    payload: WelcomeEmailRequest,
    background_tasks: BackgroundTasks,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    """
    Idempotent Welcome Email Endpoint.
    Requires: Authorization: Bearer <Supabase access token>
    
    Guarantees:
    - Derives authenticated user identity, email, and metadata securely from Supabase.
    - Uses durable database table welcome_email_events with UNIQUE(user_id).
    - Existing users logging in receive 0 emails.
    - Brand new signups (Email or Google OAuth) receive exactly one welcome email.
    - Concurrent requests are guarded by Redis distributed locking + database processing leases.
    - Failed deliveries remain retryable.
    """
    user_id = str(current_user["user_id"]).strip()
    user_email = str(current_user.get("email") or "").strip().lower()
    if not user_email or "@" not in user_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User account has no valid email address.",
        )

    # Derive name gracefully
    derived_name = (
        payload.full_name
        or current_user.get("name")
        or user_email.split("@")[0]
        or "Learner"
    )

    # 2. Query Durable Event Store
    event = get_welcome_email_event(user_id)

    # 3. Handle Existing Users vs. New Signups
    if not event:
        if not payload.is_signup:
            # Existing user login with no onboarding event -> Never send email
            logger.info(f"welcome_email_skipped: user_id={user_id} status=skipped_existing reason=no_onboarding_event")
            return {
                "success": True,
                "status": "skipped_existing",
                "message": "Existing user account. Welcome email skipped.",
            }

        # Genuine new signup onboarding flow -> Create durable event
        event, _ = create_welcome_email_event(user_id=user_id, email=user_email)
        if not event:
            return {
                "success": False,
                "status": "failed",
                "message": "Unable to initialize welcome email event.",
            }

    # 4. Check Current Event State
    current_status = event.get("status")

    if current_status == "sent":
        logger.info(f"welcome_email_skipped: user_id={user_id} status=already_sent resend_id={event.get('resend_id')}")
        return {
            "success": True,
            "status": "already_sent",
            "message": "Welcome email has already been sent.",
        }

    if current_status == "processing":
        processing_until_str = event.get("processing_until")
        if processing_until_str:
            try:
                p_until = datetime.fromisoformat(processing_until_str.replace("Z", "+00:00"))
                if datetime.now(timezone.utc) < p_until:
                    logger.info(f"welcome_email_skipped: user_id={user_id} status=processing active_lease_until={processing_until_str}")
                    return {
                        "success": True,
                        "status": "processing",
                        "message": "Welcome email is currently being processed by another worker.",
                    }
            except Exception:
                pass

    if (event.get("attempts") or 0) >= _MAX_ATTEMPTS:
        logger.warning(f"welcome_email_skipped: user_id={user_id} status=failed reason=max_attempts_exceeded")
        return {
            "success": False,
            "status": "failed",
            "message": "Maximum delivery attempts reached.",
        }

    if current_status == "failed" and not _is_backoff_ready(event):
        logger.info(f"welcome_email_retry: user_id={user_id} waiting_for_backoff attempt={event.get('attempts')}")
        return {
            "success": True,
            "status": "processing",
            "message": "Retry is scheduled under exponential backoff policy.",
        }

    # 5. Acquire Short-Lived Redis Distributed Lock (30s TTL)
    r = get_redis_client()
    lock_acquired = False
    lock_key = f"welcome_email_lock:{user_id}"
    if r:
        try:
            lock_acquired = bool(r.set(lock_key, "1", nx=True, ex=30))
            if not lock_acquired:
                logger.info(f"welcome_email_lock_failed: concurrent request for user_id={user_id}")
                return {
                    "success": True,
                    "status": "processing",
                    "message": "Welcome email dispatch already in progress.",
                }
        except Exception as lock_err:
            logger.warning(f"Redis lock attempt failed ({lock_err}) — continuing to database atomic claim.")

    # 6. Atomically Claim Event with Bounded Lease (5 minutes)
    claimed_event = claim_welcome_email_job(user_id=user_id, lease_seconds=_PROCESSING_LEASE_SECONDS)
    if not claimed_event:
        if r and lock_acquired:
            try:
                r.delete(lock_key)
            except Exception:
                pass
        return {
            "success": True,
            "status": "processing",
            "message": "Job claimed by concurrent worker.",
        }

    # 7. Hand Off to Asynchronous Background Task
    background_tasks.add_task(_process_welcome_email_job, user_id, user_email, derived_name)

    return {
        "success": True,
        "status": "queued",
        "message": "Welcome email queued for delivery.",
    }


@router.get(
    "/me",
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=60))],
)
def get_auth_me(current_user: dict = Depends(require_authenticated_user)):
    """
    Authoritative identity & role endpoint for authenticated clients.
    The frontend consumes this to determine user role ('owner' or 'student')
    and cannot forge role or owner privileges locally.
    """
    return {
        "user_id": current_user["user_id"],
        "email": current_user["email"],
        "name": current_user["name"],
        "role": current_user["role"],
        "is_owner": current_user["is_owner"],
    }


from backend.services.streak_service import (
    CANONICAL_TIMEZONE,
    DAILY_LOGIN_DIAMONDS,
    DAILY_LOGIN_XP,
    MAX_STREAK_FREEZES,
    MILESTONE_DIAMOND_BONUS,
    STREAK_FREEZE_COST,
    XP_PER_LEVEL,
    get_ist_today,
    is_missing_schema_column_error,
    normalize_active_dates,
    parse_calendar_date,
    read_user_progress_row,
)


class SyncStreakRequest(BaseModel):
    sync_level: bool = False


def _read_user_progress_row(sb: Any, user_id: str) -> Optional[Dict[str, Any]]:
    """Read existing user_progress row safely across live DB and mocks."""
    return read_user_progress_row(sb, user_id)


def _award_daily_login_xp_if_needed(
    sb: Any,
    user_id: str,
    today_iso: str,
    pre_row: Optional[Dict[str, Any]],
) -> Tuple[int, Optional[int], Optional[int]]:
    """
    Compare-and-set fallback that awards DAILY_LOGIN_XP once per IST day when
    running against an older record_daily_login RPC that lacks xp_awarded.
    """
    post_row = _read_user_progress_row(sb, user_id)
    if post_row is None:
        return 0, None, None

    pre_date = str(pre_row.get("last_login_date") or "").strip()[:10] if pre_row else ""
    base_xp = int(post_row.get("total_xp") or 0)
    cur_lvl = post_row.get("level")
    should_award = (pre_row is None) or (pre_date != today_iso) or (base_xp == 0)

    if not should_award:
        fallback_lvl = int(cur_lvl) if cur_lvl is not None else (base_xp // XP_PER_LEVEL)
        return 0, base_xp, fallback_lvl

    new_xp = base_xp + DAILY_LOGIN_XP
    new_level = new_xp // XP_PER_LEVEL
    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        upd = (
            sb.table("user_progress")
            .update({
                "total_xp": new_xp,
                "level": new_level,
                "updated_at": now_iso,
            })
            .eq("user_id", user_id)
            .eq("total_xp", base_xp)
            .execute()
        )
        upd_rows = getattr(upd, "data", None)
        if isinstance(upd_rows, list) and upd_rows:
            row0 = upd_rows[0] if isinstance(upd_rows[0], dict) else {}
            raw_xp = row0.get("total_xp")
            raw_lvl = row0.get("level")
            saved_xp = int(raw_xp) if raw_xp is not None else new_xp
            saved_lvl = (
                int(raw_lvl) if raw_lvl is not None else (saved_xp // XP_PER_LEVEL)
            )
            return DAILY_LOGIN_XP, saved_xp, saved_lvl

        refreshed = _read_user_progress_row(sb, user_id)
        if refreshed:
            ref_xp = int(refreshed.get("total_xp") or 0)
            raw_ref_lvl = refreshed.get("level")
            ref_lvl = (
                int(raw_ref_lvl)
                if raw_ref_lvl is not None
                else (ref_xp // XP_PER_LEVEL)
            )
            return 0, ref_xp, ref_lvl
    except Exception as xp_err:
        logger.warning(f"Daily login XP compare-and-set notice for {user_id}: {xp_err}")

    fallback_lvl = int(cur_lvl) if cur_lvl is not None else (base_xp // XP_PER_LEVEL)
    return 0, base_xp, fallback_lvl


@router.post(
    "/sync-streak",
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=30))],
)
def sync_daily_streak_endpoint(
    payload: Optional[SyncStreakRequest] = None,
    current_user: dict = Depends(require_authenticated_user),
):
    """
    Authoritative backend endpoint for daily login streak, daily +10 XP reward,
    Diamonds, Streak Freezes, and level synchronization (P1-07). Derives user_id
    exclusively from verified JWT and executes service-role RPCs `record_daily_login`
    / `recalculate_user_level` using canonical IST calendar days.
    """
    user_id = current_user.get("user_id", "")
    sync_level = bool(payload.sync_level) if payload else False
    today_d = get_ist_today()
    yesterday_d = today_d - timedelta(days=1)
    two_days_ago_d = today_d - timedelta(days=2)
    today_iso = today_d.isoformat()
    yesterday_iso = yesterday_d.isoformat()
    two_days_ago_iso = two_days_ago_d.isoformat()

    sb = get_supabase()
    if not sb or not is_valid_uuid(user_id):
        return {
            "success": True,
            "streak_days": 1,
            "last_login_date": today_iso,
            "server_today": today_iso,
            "timezone": CANONICAL_TIMEZONE,
            "xp_awarded": 0,
            "diamonds": 0,
            "diamonds_awarded": 0,
            "streak_freezes": 1,
            "streak_freeze_used": False,
            "active_dates": [today_iso],
        }

    streak_days = 1
    last_login_date = today_iso
    xp_awarded = 0
    total_xp: Optional[int] = None
    level: Optional[int] = None
    diamonds: Optional[int] = None
    diamonds_awarded = 0
    streak_freezes: Optional[int] = None
    streak_freeze_used = False
    active_dates: List[str] = [today_iso]

    pre_row = _read_user_progress_row(sb, user_id)

    try:
        rpc_res = sb.rpc("record_daily_login", {"p_user_id": user_id}).execute()
        rpc_data = rpc_res.data
        if isinstance(rpc_data, list) and rpc_data:
            rpc_data = rpc_data[0]
        if isinstance(rpc_data, dict):
            streak_days = max(1, int(rpc_data.get("streak_days") or 1))
            if rpc_data.get("last_login_date"):
                last_login_date = str(rpc_data["last_login_date"])[:10]

            # Reconcile legacy Postgres CURRENT_DATE (UTC) lag during 00:00-05:30 IST
            if rpc_data.get("timezone") != CANONICAL_TIMEZONE and last_login_date == yesterday_iso:
                pre_date_str = str(pre_row.get("last_login_date") or "").strip()[:10] if pre_row else ""
                pre_streak = int(pre_row.get("streak_days") or 0) if pre_row else 0
                if pre_date_str == today_iso:
                    streak_days = max(1, pre_streak)
                elif pre_date_str == yesterday_iso:
                    streak_days = max(1, pre_streak) + 1
                else:
                    streak_days = 1
                last_login_date = today_iso
                try:
                    sb.table("user_progress").update({
                        "streak_days": streak_days,
                        "last_login_date": today_iso,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }).eq("user_id", user_id).execute()
                except Exception:
                    pass

            if "xp_awarded" in rpc_data:
                xp_awarded = int(rpc_data.get("xp_awarded") or 0)
                if rpc_data.get("total_xp") is not None:
                    total_xp = int(rpc_data["total_xp"])
                if rpc_data.get("level") is not None:
                    level = int(rpc_data["level"])
            else:
                xp_awarded, total_xp, level = _award_daily_login_xp_if_needed(
                    sb, user_id, today_iso, pre_row
                )

            if rpc_data.get("diamonds") is not None:
                diamonds = max(0, int(rpc_data["diamonds"]))
            diamonds_awarded = int(rpc_data.get("diamonds_awarded") or 0)
            if rpc_data.get("streak_freezes") is not None:
                streak_freezes = max(0, int(rpc_data["streak_freezes"]))
            streak_freeze_used = bool(rpc_data.get("streak_freeze_used", False))
            if rpc_data.get("active_dates") is not None:
                active_dates = normalize_active_dates(rpc_data.get("active_dates"), today_iso)
            else:
                active_dates = normalize_active_dates(
                    pre_row.get("active_dates") if pre_row else None,
                    last_login_date,
                )
    except Exception as rpc_err:
        logger.warning(f"record_daily_login RPC fallback for {user_id}: {rpc_err}")
        try:
            last_login_date = today_iso
            now_iso = datetime.now(timezone.utc).isoformat()
            existing = pre_row or _read_user_progress_row(sb, user_id)

            if existing:
                cur_streak = int(existing.get("streak_days") or 0)
                prev_date = str(existing.get("last_login_date") or "").strip()[:10]
                cur_xp = int(existing.get("total_xp") or 0)
                cur_daily_xp = int(existing.get("daily_login_xp") or 0)
                last_xp_date = str(existing.get("last_login_xp_date") or "").strip()[:10]
                cur_diamonds = max(0, int(existing.get("diamonds") or 0))
                cur_freezes = max(0, int(existing.get("streak_freezes") if existing.get("streak_freezes") is not None else 1))
                last_freeze = str(existing.get("last_freeze_date") or "").strip()[:10]

                if prev_date == today_iso:
                    streak_days = max(1, cur_streak)
                elif prev_date == yesterday_iso:
                    streak_days = max(0, cur_streak) + 1
                elif prev_date == two_days_ago_iso and cur_freezes > 0 and last_freeze != yesterday_iso:
                    cur_freezes -= 1
                    last_freeze = yesterday_iso
                    streak_freeze_used = True
                    streak_days = max(0, cur_streak) + 1
                else:
                    streak_days = 1

                already_awarded_today = (last_xp_date == today_iso) or (prev_date == today_iso and cur_xp > 0)
                if not already_awarded_today:
                    xp_awarded = DAILY_LOGIN_XP
                    cur_daily_xp += DAILY_LOGIN_XP
                    total_xp = cur_xp + DAILY_LOGIN_XP
                    milestone_bonus = MILESTONE_DIAMOND_BONUS.get(streak_days, 0)
                    if milestone_bonus > 0 and cur_freezes < MAX_STREAK_FREEZES:
                        cur_freezes = min(MAX_STREAK_FREEZES, cur_freezes + 1)
                    diamonds_awarded = DAILY_LOGIN_DIAMONDS + milestone_bonus
                    diamonds = cur_diamonds + diamonds_awarded
                    last_xp_date = today_iso
                else:
                    xp_awarded = 0
                    diamonds_awarded = 0
                    total_xp = cur_xp
                    diamonds = cur_diamonds

                streak_freezes = cur_freezes
                level = total_xp // XP_PER_LEVEL
                existing_dates = normalize_active_dates(existing.get("active_dates"))
                if today_iso not in existing_dates:
                    existing_dates.insert(0, today_iso)
                active_dates = existing_dates[:60]

                ext_payload = {
                    "streak_days": streak_days,
                    "last_login_date": today_iso,
                    "daily_login_xp": cur_daily_xp,
                    "last_login_xp_date": last_xp_date,
                    "total_xp": total_xp,
                    "level": level,
                    "diamonds": diamonds,
                    "streak_freezes": streak_freezes,
                    "last_freeze_date": last_freeze or None,
                    "active_dates": active_dates,
                    "last_active_at": now_iso,
                    "updated_at": now_iso,
                }
                try:
                    sb.table("user_progress").update(ext_payload).eq("user_id", user_id).execute()
                except Exception as col_err:
                    if is_missing_schema_column_error(col_err):
                        sb.table("user_progress").update({
                            "streak_days": streak_days,
                            "last_login_date": today_iso,
                            "total_xp": total_xp,
                            "level": level,
                            "last_active_at": now_iso,
                            "updated_at": now_iso,
                        }).eq("user_id", user_id).execute()
                    else:
                        raise
            else:
                streak_days = 1
                xp_awarded = DAILY_LOGIN_XP
                total_xp = DAILY_LOGIN_XP
                level = total_xp // XP_PER_LEVEL
                diamonds_awarded = DAILY_LOGIN_DIAMONDS
                diamonds = DAILY_LOGIN_DIAMONDS
                streak_freezes = 1
                active_dates = [today_iso]
                ext_insert = {
                    "user_id": user_id,
                    "streak_days": 1,
                    "last_login_date": today_iso,
                    "daily_login_xp": DAILY_LOGIN_XP,
                    "last_login_xp_date": today_iso,
                    "total_xp": total_xp,
                    "level": level,
                    "diamonds": diamonds,
                    "streak_freezes": 1,
                    "active_dates": active_dates,
                    "last_active_at": now_iso,
                    "updated_at": now_iso,
                }
                try:
                    sb.table("user_progress").insert(ext_insert).execute()
                except Exception as col_err:
                    if is_missing_schema_column_error(col_err):
                        sb.table("user_progress").insert({
                            "user_id": user_id,
                            "streak_days": 1,
                            "last_login_date": today_iso,
                            "total_xp": total_xp,
                            "level": level,
                            "last_active_at": now_iso,
                            "updated_at": now_iso,
                        }).execute()
                    else:
                        raise
        except Exception as fb_err:
            logger.warning(f"user_progress server fallback failed for {user_id}: {fb_err}")

    if sync_level:
        xp_before_recalc = total_xp
        try:
            lvl_res = sb.rpc("recalculate_user_level", {"p_user_id": user_id}).execute()
            lvl_data = lvl_res.data
            if isinstance(lvl_data, list) and lvl_data:
                lvl_data = lvl_data[0]
            if isinstance(lvl_data, dict):
                recalc_xp = lvl_data.get("total_xp")
                recalc_level = lvl_data.get("level")
                # Legacy recalculate_user_level adds old pre-reset XP; preserve fresh XP.
                if (
                    lvl_data.get("xp_model") != "fresh_v2"
                    and xp_before_recalc is not None
                    and recalc_xp is not None
                ):
                    total_xp = xp_before_recalc
                    level = total_xp // XP_PER_LEVEL
                    if int(recalc_xp) != xp_before_recalc:
                        try:
                            sb.table("user_progress").update({
                                "total_xp": total_xp,
                                "level": level,
                                "updated_at": datetime.now(timezone.utc).isoformat(),
                            }).eq("user_id", user_id).execute()
                        except Exception:
                            pass
                else:
                    if recalc_xp is not None:
                        total_xp = int(recalc_xp)
                    if recalc_level is not None:
                        level = int(recalc_level)
        except Exception as lvl_err:
            logger.debug(f"recalculate_user_level RPC notice for {user_id}: {lvl_err}")

    resp: Dict[str, Any] = {
        "success": True,
        "streak_days": streak_days,
        "last_login_date": last_login_date,
        "server_today": today_iso,
        "timezone": CANONICAL_TIMEZONE,
        "xp_awarded": xp_awarded,
        "diamonds_awarded": diamonds_awarded,
        "streak_freeze_used": streak_freeze_used,
        "active_dates": active_dates,
    }
    if total_xp is not None:
        resp["total_xp"] = total_xp
    if level is not None:
        resp["level"] = level
    if diamonds is not None:
        resp["diamonds"] = diamonds
    elif pre_row and pre_row.get("diamonds") is not None:
        resp["diamonds"] = max(0, int(pre_row["diamonds"]))
    if streak_freezes is not None:
        resp["streak_freezes"] = streak_freezes
    elif pre_row and pre_row.get("streak_freezes") is not None:
        resp["streak_freezes"] = max(0, int(pre_row["streak_freezes"]))
    return resp


@router.post(
    "/streak-freeze",
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=15))],
)
def purchase_streak_freeze_endpoint(
    current_user: dict = Depends(require_authenticated_user),
):
    """Spend 20 Diamonds atomically via RPC to equip an extra Streak Freeze (max 3)."""
    user_id = current_user.get("user_id", "")
    sb = get_supabase()
    if not sb or not is_valid_uuid(user_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid authenticated user required.",
        )

    try:
        rpc_res = sb.rpc("purchase_streak_freeze", {"p_user_id": user_id}).execute()
        rpc_data = rpc_res.data
        if isinstance(rpc_data, list) and rpc_data:
            rpc_data = rpc_data[0]
        if isinstance(rpc_data, dict):
            return {
                "success": bool(rpc_data.get("success", False)),
                "purchased": bool(rpc_data.get("purchased", False)),
                "message": str(rpc_data.get("message") or ""),
                "diamonds": int(rpc_data.get("diamonds") or 0),
                "streak_freezes": int(rpc_data.get("streak_freezes") or 0),
            }
    except Exception as rpc_err:
        if not is_missing_schema_column_error(rpc_err):
            logger.warning(f"purchase_streak_freeze RPC fallback notice: {rpc_err}")

    row = _read_user_progress_row(sb, user_id)
    if not row:
        return {
            "success": False,
            "purchased": False,
            "message": "Complete your first daily check-in before purchasing a freeze.",
            "diamonds": 0,
            "streak_freezes": 0,
        }

    cur_diamonds = max(0, int(row.get("diamonds") or 0))
    cur_freezes = max(0, int(row.get("streak_freezes") or 0))
    if cur_freezes >= MAX_STREAK_FREEZES:
        return {
            "success": True,
            "purchased": False,
            "message": f"You already carry the maximum of {MAX_STREAK_FREEZES} Streak Freezes.",
            "diamonds": cur_diamonds,
            "streak_freezes": cur_freezes,
        }
    if cur_diamonds < STREAK_FREEZE_COST:
        return {
            "success": False,
            "purchased": False,
            "message": f"You need {STREAK_FREEZE_COST} Diamonds to equip a Streak Freeze (have {cur_diamonds}).",
            "diamonds": cur_diamonds,
            "streak_freezes": cur_freezes,
        }

    new_diamonds = cur_diamonds - STREAK_FREEZE_COST
    new_freezes = cur_freezes + 1
    try:
        sb.table("user_progress").update({
            "diamonds": new_diamonds,
            "streak_freezes": new_freezes,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("user_id", user_id).eq("diamonds", cur_diamonds).execute()
        return {
            "success": True,
            "purchased": True,
            "message": "Streak Freeze equipped! Your streak is protected if you miss 1 day.",
            "diamonds": new_diamonds,
            "streak_freezes": new_freezes,
        }
    except Exception as err:
        if is_missing_schema_column_error(err):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Run migration 20261231_streak_system_hardening.sql to enable Diamonds & Streak Freezes.",
            )
        raise HTTPException(status_code=500, detail="Failed to purchase Streak Freeze.")
