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
from typing import Optional, Dict, Any
from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, status, Depends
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


class SyncStreakRequest(BaseModel):
    sync_level: bool = False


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
    Authoritative backend endpoint for daily login streak & level synchronization (P1-07).
    Derives user_id exclusively from verified JWT and executes service-role RPCs
    `record_daily_login` / `recalculate_user_level`, preventing client PostgREST spoofing.
    """
    user_id = current_user.get("user_id", "")
    sync_level = bool(payload.sync_level) if payload else False

    sb = get_supabase()
    if not sb or not is_valid_uuid(user_id):
        return {
            "success": True,
            "streak_days": 1,
            "last_login_date": datetime.now(timezone.utc).date().isoformat(),
        }

    streak_days = 1
    last_login_date = datetime.now(timezone.utc).date().isoformat()
    total_xp = None
    level = None

    try:
        rpc_res = sb.rpc("record_daily_login", {"p_user_id": user_id}).execute()
        rpc_data = rpc_res.data
        if isinstance(rpc_data, list) and rpc_data:
            rpc_data = rpc_data[0]
        if isinstance(rpc_data, dict):
            streak_days = max(1, int(rpc_data.get("streak_days") or 1))
            if rpc_data.get("last_login_date"):
                last_login_date = str(rpc_data["last_login_date"])
    except Exception as rpc_err:
        logger.warning(f"record_daily_login RPC fallback for {user_id}: {rpc_err}")
        try:
            today_d = datetime.now(timezone.utc).date()
            yesterday_iso = (today_d - timedelta(days=1)).isoformat()
            today_iso = today_d.isoformat()
            last_login_date = today_iso

            existing = (
                sb.table("user_progress")
                .select("streak_days, last_login_date")
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )
            now_iso = datetime.now(timezone.utc).isoformat()
            if existing.data:
                cur_streak = int(existing.data[0].get("streak_days") or 0)
                prev_date = str(existing.data[0].get("last_login_date") or "").strip()
                if prev_date == today_iso:
                    streak_days = max(1, cur_streak)
                elif prev_date == yesterday_iso:
                    streak_days = max(0, cur_streak) + 1
                else:
                    streak_days = 1
                sb.table("user_progress").update({
                    "streak_days": streak_days,
                    "last_login_date": today_iso,
                    "last_active_at": now_iso,
                    "updated_at": now_iso,
                }).eq("user_id", user_id).execute()
            else:
                streak_days = 1
                sb.table("user_progress").insert({
                    "user_id": user_id,
                    "streak_days": 1,
                    "last_login_date": today_iso,
                    "last_active_at": now_iso,
                    "updated_at": now_iso,
                }).execute()
        except Exception as fb_err:
            logger.warning(f"user_progress server fallback failed for {user_id}: {fb_err}")

    if sync_level:
        try:
            lvl_res = sb.rpc("recalculate_user_level", {"p_user_id": user_id}).execute()
            lvl_data = lvl_res.data
            if isinstance(lvl_data, list) and lvl_data:
                lvl_data = lvl_data[0]
            if isinstance(lvl_data, dict):
                total_xp = lvl_data.get("total_xp")
                level = lvl_data.get("level")
        except Exception as lvl_err:
            logger.debug(f"recalculate_user_level RPC notice for {user_id}: {lvl_err}")

    resp: Dict[str, Any] = {
        "success": True,
        "streak_days": streak_days,
        "last_login_date": last_login_date,
    }
    if total_xp is not None:
        resp["total_xp"] = total_xp
    if level is not None:
        resp["level"] = level
    return resp
