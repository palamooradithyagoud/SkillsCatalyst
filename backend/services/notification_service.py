"""
backend/services/notification_service.py
Core Notification & Web Push Service Layer for SkillsCatalyst.
Manages push subscriptions, user preferences, in-app notification records,
delivery via VAPID Web Push, and duplicate prevention.
"""

import uuid
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from typing import Dict, Any, List, Optional, Tuple

from backend.services.supabase_service import get_supabase
from backend.services.web_push_service import send_web_push, is_vapid_configured
from backend.services.cache_service import get_redis_client
from backend.services.streak_service import (
    CANONICAL_TIMEZONE as DEFAULT_TIMEZONE,
    evaluate_streak_reminder_state,
    get_ist_date_str,
    is_missing_schema_column_error,
    parse_calendar_date,
)
from backend.models.notification import NotificationType

logger = logging.getLogger("skillscatalyst.notifications")

STREAK_MILESTONES = {7, 14, 30, 50, 100}


def get_current_date_str(tz_name: str = DEFAULT_TIMEZONE) -> str:
    """Returns today's date string (YYYY-MM-DD) for the given timezone."""
    if tz_name == DEFAULT_TIMEZONE:
        return get_ist_date_str()
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = ZoneInfo(DEFAULT_TIMEZONE)
    return datetime.now(tz).strftime("%Y-%m-%d")


# =====================================================================
# 1. PUSH SUBSCRIPTIONS MANAGEMENT (MULTI-DEVICE SUPPORT)
# =====================================================================

def save_push_subscription(
    user_id: str,
    endpoint: str,
    p256dh: str,
    auth: str,
    user_agent: str = "",
) -> Dict[str, Any]:
    """
    Saves or updates a Web Push subscription.
    Each unique endpoint corresponds to a specific browser/device instance.
    Does not overwrite subscriptions belonging to other devices of the user.
    """
    sb = get_supabase()
    if not sb:
        raise RuntimeError("Database connection unavailable")

    endpoint_clean = endpoint.strip()
    payload = {
        "user_id": user_id,
        "endpoint": endpoint_clean,
        "p256dh": p256dh.strip(),
        "auth": auth.strip(),
        "user_agent": user_agent or "",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        # Upsert by unique constraint on endpoint
        res = sb.table("push_subscriptions").upsert(payload, on_conflict="endpoint").execute()
        data = res.data[0] if res.data else payload
        logger.info(f"Saved push subscription for user {user_id} on endpoint {endpoint_clean[:35]}...")
        return data
    except Exception as e:
        logger.error(f"Failed to save push subscription for user {user_id}: {e}")
        raise


def remove_push_subscription(user_id: str, endpoint: str) -> bool:
    """Removes a push subscription for the specified user and endpoint."""
    sb = get_supabase()
    if not sb:
        return False

    try:
        sb.table("push_subscriptions").delete().eq("user_id", user_id).eq("endpoint", endpoint.strip()).execute()
        logger.info(f"Removed push subscription for user {user_id} on endpoint {endpoint[:35]}...")
        return True
    except Exception as e:
        logger.error(f"Failed to remove push subscription: {e}")
        return False


def purge_expired_subscription(endpoint: str) -> None:
    """Purges a dead/expired push subscription (HTTP 404 or 410 Gone) across all users."""
    sb = get_supabase()
    if not sb or not endpoint:
        return

    try:
        sb.table("push_subscriptions").delete().eq("endpoint", endpoint.strip()).execute()
        logger.info(f"Purged expired push subscription endpoint: {endpoint[:35]}...")
    except Exception as e:
        logger.warning(f"Error purging expired subscription: {e}")


# =====================================================================
# 2. NOTIFICATION PREFERENCES
# =====================================================================

def get_user_preferences(user_id: str) -> Dict[str, Any]:
    """Retrieves user notification preferences or returns sensible defaults."""
    default_prefs = {
        "user_id": user_id,
        "streak_enabled": True,
        "events_enabled": True,
        "scholarships_enabled": True,
    }

    sb = get_supabase()
    if not sb:
        return default_prefs

    try:
        res = sb.table("notification_preferences").select("*").eq("user_id", user_id).limit(1).execute()
        if res.data and len(res.data) > 0:
            return res.data[0]
        return default_prefs
    except Exception as e:
        logger.warning(f"Failed to retrieve notification preferences for {user_id}: {e}")
        return default_prefs


def update_user_preferences(
    user_id: str,
    streak_enabled: Optional[bool] = None,
    events_enabled: Optional[bool] = None,
    scholarships_enabled: Optional[bool] = None,
) -> Dict[str, Any]:
    """Updates or initializes user notification preferences."""
    current = get_user_preferences(user_id)
    update_data: Dict[str, Any] = {
        "user_id": user_id,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    if streak_enabled is not None:
        update_data["streak_enabled"] = streak_enabled
    else:
        update_data["streak_enabled"] = current.get("streak_enabled", True)

    if events_enabled is not None:
        update_data["events_enabled"] = events_enabled
    else:
        update_data["events_enabled"] = current.get("events_enabled", True)

    if scholarships_enabled is not None:
        update_data["scholarships_enabled"] = scholarships_enabled
    else:
        update_data["scholarships_enabled"] = current.get("scholarships_enabled", True)

    sb = get_supabase()
    if not sb:
        return update_data

    try:
        res = sb.table("notification_preferences").upsert(update_data, on_conflict="user_id").execute()
        return res.data[0] if res.data else update_data
    except Exception as e:
        logger.error(f"Failed to update notification preferences for user {user_id}: {e}")
        raise


# =====================================================================
# 3. NOTIFICATION DISPATCH & DEDUPLICATION
# =====================================================================

def send_notification(
    user_id: str,
    notification_type: str,
    title: str,
    body: str,
    url: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    check_preferences: bool = True,
) -> Optional[Dict[str, Any]]:
    """
    Sends an in-app and Web Push notification to a user.
    - Honors user preferences (streak_enabled, events_enabled, scholarships_enabled).
    - Prevents duplicates based on metadata (source_id for events/scholarships, streak_date for streaks).
    - Dispatches Web Push to all active devices of the user.
    - Purges expired endpoints automatically upon HTTP 404/410.
    """
    sb = get_supabase()
    if not sb:
        logger.error("Supabase client is not available")
        return None

    meta = metadata.copy() if metadata else {}

    # 1. Preferences check
    if check_preferences:
        prefs = get_user_preferences(user_id)
        if notification_type == NotificationType.STREAK.value and not prefs.get("streak_enabled", True):
            logger.info(f"Skipping streak notification for user {user_id}: streak notifications disabled.")
            return None
        elif notification_type == NotificationType.EVENT.value and not prefs.get("events_enabled", True):
            logger.info(f"Skipping event notification for user {user_id}: event notifications disabled.")
            return None
        elif notification_type == NotificationType.SCHOLARSHIP.value and not prefs.get("scholarships_enabled", True):
            logger.info(f"Skipping scholarship notification for user {user_id}: scholarship notifications disabled.")
            return None

    # 2. Application-level deduplication check
    source_id = meta.get("source_id")
    streak_date = meta.get("streak_date")
    milestone_day = meta.get("milestone_day")

    try:
        if notification_type in (NotificationType.EVENT.value, NotificationType.SCHOLARSHIP.value) and source_id:
            existing = (
                sb.table("notifications")
                .select("id")
                .eq("user_id", user_id)
                .eq("type", notification_type)
                .filter("metadata->>source_id", "eq", str(source_id))
                .limit(1)
                .execute()
            )
            if existing.data and len(existing.data) > 0:
                logger.info(f"Deduplication: {notification_type} notification for source_id {source_id} already exists for user {user_id}. Skipping.")
                return None

        elif notification_type == NotificationType.STREAK.value:
            source_type = str(meta.get("source_type") or "").strip()
            if streak_date:
                existing = (
                    sb.table("notifications")
                    .select("id, metadata")
                    .eq("user_id", user_id)
                    .eq("type", notification_type)
                    .filter("metadata->>streak_date", "eq", str(streak_date))
                    .limit(5)
                    .execute()
                )
                rows = existing.data or []
                for row in rows:
                    row_meta = row.get("metadata") if isinstance(row, dict) else None
                    if not isinstance(row_meta, dict) or not source_type:
                        logger.info(f"Deduplication: Streak reminder already sent to user {user_id} on {streak_date}. Skipping.")
                        return None
                    if str(row_meta.get("source_type") or "").strip() == source_type:
                        logger.info(f"Deduplication: {source_type} notification already sent to user {user_id} on {streak_date}. Skipping.")
                        return None

            if milestone_day:
                existing = (
                    sb.table("notifications")
                    .select("id")
                    .eq("user_id", user_id)
                    .eq("type", notification_type)
                    .filter("metadata->>milestone_day", "eq", str(milestone_day))
                    .limit(1)
                    .execute()
                )
                if existing.data and len(existing.data) > 0:
                    logger.info(f"Deduplication: Streak milestone {milestone_day} already notified to user {user_id}. Skipping.")
                    return None

        elif notification_type == NotificationType.PROFILE_VIEW.value:
            viewer_id = meta.get("viewer_id")
            view_date = meta.get("view_date")
            if viewer_id and view_date:
                existing = (
                    sb.table("notifications")
                    .select("id")
                    .eq("user_id", user_id)
                    .eq("type", notification_type)
                    .filter("metadata->>viewer_id", "eq", str(viewer_id))
                    .filter("metadata->>view_date", "eq", str(view_date))
                    .limit(1)
                    .execute()
                )
                if existing.data and len(existing.data) > 0:
                    logger.info(
                        f"Deduplication: profile_view from {viewer_id} to {user_id} on {view_date} already exists. Skipping."
                    )
                    return None
    except Exception as e:
        logger.warning(f"Error checking notification deduplication (proceeding with caution): {e}")

    # 3. Create In-App Notification Record
    notif_id = str(uuid.uuid4())
    record = {
        "id": notif_id,
        "user_id": user_id,
        "type": notification_type,
        "title": title.strip(),
        "body": body.strip(),
        "url": url,
        "metadata": meta,
        "is_read": False,
        "sent_at": datetime.now(timezone.utc).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        ins_res = sb.table("notifications").insert(record).execute()
        created_notif = ins_res.data[0] if ins_res.data else record
    except Exception as e:
        logger.error(f"Failed to insert notification record in Supabase: {e}")
        # If failure is a unique constraint violation (dedup index), return gracefully
        if "idx_notifications_" in str(e):
            logger.info(f"Notification caught by DB unique deduplication index for user {user_id}")
            return None
        raise

    # 4. Dispatch Web Push to all devices subscribed by user
    try:
        subs_res = sb.table("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", user_id).execute()
        subscriptions = subs_res.data or []
        for sub in subscriptions:
            success, is_expired, err = send_web_push(
                subscription=sub,
                title=title,
                body=body,
                url=url,
                notification_type=notification_type,
                notification_id=notif_id,
                metadata=meta,
            )
            if is_expired:
                # Purge invalid/unregistered subscription
                purge_expired_subscription(sub.get("endpoint", ""))
    except Exception as e:
        logger.warning(f"Web Push delivery error for user {user_id}: {e}")

    return created_notif


def send_bulk_notifications(
    user_ids: List[str],
    notification_type: str,
    title: str,
    body: str,
    url: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    batch_size: int = 100,
    check_preferences: bool = True,
) -> int:
    """
    Sends notifications to multiple users using batched Supabase queries,
    bulk inserts, and bounded parallel Web Push delivery (avoids O(N*5) sequential fan-out).
    Returns the count of successfully created notifications.
    """
    if not user_ids:
        return 0

    sb = get_supabase()
    if not sb:
        logger.error("Supabase client is not available")
        return 0

    # Deduplicate user IDs preserving order
    unique_user_ids: List[str] = []
    seen_uids = set()
    for uid in user_ids:
        if uid and uid not in seen_uids:
            seen_uids.add(uid)
            unique_user_ids.append(uid)

    if not unique_user_ids:
        return 0

    meta = metadata.copy() if metadata else {}
    pref_col_map = {
        NotificationType.STREAK.value: "streak_enabled",
        NotificationType.EVENT.value: "events_enabled",
        NotificationType.SCHOLARSHIP.value: "scholarships_enabled",
    }
    pref_col = pref_col_map.get(notification_type)
    source_id = meta.get("source_id")
    streak_date = meta.get("streak_date")
    milestone_day = meta.get("milestone_day")

    sent_count = 0
    for i in range(0, len(unique_user_ids), max(1, batch_size)):
        chunk = unique_user_ids[i:i + max(1, batch_size)]

        # 1. Batch preference check (1 query per chunk)
        eligible = chunk
        if check_preferences and pref_col:
            try:
                pref_res = (
                    sb.table("notification_preferences")
                    .select(f"user_id, {pref_col}")
                    .in_("user_id", chunk)
                    .execute()
                )
                disabled = {
                    r["user_id"]
                    for r in (pref_res.data or [])
                    if r.get(pref_col) is False
                }
                if disabled:
                    eligible = [uid for uid in chunk if uid not in disabled]
            except Exception as pref_err:
                logger.warning(f"Batch preference lookup failed for chunk: {pref_err}")

        if not eligible:
            continue

        # 2. Batch deduplication check (1 query per chunk when applicable)
        already_sent = set()
        try:
            if notification_type in (NotificationType.EVENT.value, NotificationType.SCHOLARSHIP.value) and source_id:
                ex_res = (
                    sb.table("notifications")
                    .select("user_id")
                    .in_("user_id", eligible)
                    .eq("type", notification_type)
                    .filter("metadata->>source_id", "eq", str(source_id))
                    .execute()
                )
                already_sent = {r["user_id"] for r in (ex_res.data or []) if r.get("user_id")}
            elif notification_type == NotificationType.STREAK.value and (streak_date or milestone_day):
                q = (
                    sb.table("notifications")
                    .select("user_id")
                    .in_("user_id", eligible)
                    .eq("type", notification_type)
                )
                if streak_date:
                    q = q.filter("metadata->>streak_date", "eq", str(streak_date))
                if milestone_day:
                    q = q.filter("metadata->>milestone_day", "eq", str(milestone_day))
                ex_res = q.execute()
                already_sent = {r["user_id"] for r in (ex_res.data or []) if r.get("user_id")}
        except Exception as dedup_err:
            logger.warning(f"Batch dedup check failed for chunk: {dedup_err}")

        target_uids = [uid for uid in eligible if uid not in already_sent]
        if not target_uids:
            continue

        # 3. Bulk insert notification rows (1 query per chunk)
        now_iso = datetime.now(timezone.utc).isoformat()
        records = []
        notif_id_by_uid: Dict[str, str] = {}
        for uid in target_uids:
            nid = str(uuid.uuid4())
            notif_id_by_uid[uid] = nid
            records.append({
                "id": nid,
                "user_id": uid,
                "type": notification_type,
                "title": title.strip(),
                "body": body.strip(),
                "url": url,
                "metadata": meta,
                "is_read": False,
                "sent_at": now_iso,
                "created_at": now_iso,
            })

        inserted_uids: List[str] = []
        try:
            ins_res = sb.table("notifications").insert(records).execute()
            inserted_rows = ins_res.data if isinstance(ins_res.data, list) else records
            inserted_uids = [r["user_id"] for r in inserted_rows if r.get("user_id")] or target_uids
            sent_count += len(inserted_uids)
        except Exception as bulk_err:
            if "idx_notifications_" in str(bulk_err):
                # Partial unique constraint race inside chunk -> safely insert individually
                for rec in records:
                    try:
                        sb.table("notifications").insert(rec).execute()
                        inserted_uids.append(rec["user_id"])
                        sent_count += 1
                    except Exception:
                        pass
            else:
                logger.error(f"Bulk notifications insert failed: {bulk_err}")
                continue

        if not inserted_uids:
            continue

        # 4. Batch fetch push subscriptions & deliver in bounded threadpool (1 query per chunk)
        try:
            subs_res = (
                sb.table("push_subscriptions")
                .select("user_id, endpoint, p256dh, auth")
                .in_("user_id", inserted_uids)
                .execute()
            )
            subscriptions = subs_res.data or []
            if subscriptions:
                def _push_one(sub_row: Dict[str, Any]):
                    uid_sub = sub_row.get("user_id", "")
                    nid_sub = notif_id_by_uid.get(uid_sub, "")
                    try:
                        _ok, is_expired, _err = send_web_push(
                            subscription=sub_row,
                            title=title,
                            body=body,
                            url=url,
                            notification_type=notification_type,
                            notification_id=nid_sub,
                            metadata=meta,
                        )
                        if is_expired:
                            purge_expired_subscription(sub_row.get("endpoint", ""))
                    except Exception as push_exc:
                        logger.warning(f"Web Push delivery error for user {uid_sub}: {push_exc}")

                with ThreadPoolExecutor(max_workers=8) as pool:
                    list(pool.map(_push_one, subscriptions))
        except Exception as subs_err:
            logger.warning(f"Batch Web Push delivery error: {subs_err}")

    return sent_count


# =====================================================================
# 4. IN-APP NOTIFICATION CENTER QUERIES & MUTATIONS
# =====================================================================

def _extract_source_id(item: Dict[str, Any], prefix: str) -> str:
    """Resolves a referenced record UUID from notification metadata or url query string."""
    meta = item.get("metadata") or {}
    sid = str(meta.get("source_id") or "").strip()
    if sid:
        return sid
    raw_url = str(item.get("url") or "")
    marker = f"{prefix}="
    if marker in raw_url:
        return raw_url.split(marker, 1)[1].split("&", 1)[0].strip()
    return ""


def _hydrate_notification_media(sb, items: List[Dict[str, Any]]) -> None:
    """Batches real event banners, scholarship thumbnails, and peer avatars onto notifications."""
    if not items or not sb:
        return

    event_ids: List[str] = []
    scholarship_ids: List[str] = []
    actor_ids: List[str] = []

    for item in items:
        meta = dict(item.get("metadata") or {})
        item["metadata"] = meta
        ntype = str(item.get("type") or "")

        if (ntype == NotificationType.EVENT.value or meta.get("source_type") == "event") and not meta.get("image_url"):
            eid = _extract_source_id(item, "eventId")
            if eid and eid not in event_ids:
                event_ids.append(eid)

        if (ntype == NotificationType.SCHOLARSHIP.value or meta.get("source_type") == "scholarship") and not meta.get("image_url"):
            sid = _extract_source_id(item, "scholarshipId")
            if sid and sid not in scholarship_ids:
                scholarship_ids.append(sid)

        actor_id = str(
            meta.get("viewer_id") or meta.get("follower_id") or meta.get("sender_id") or ""
        ).strip()
        if actor_id and not (meta.get("actor_avatar_url") or meta.get("viewer_avatar_url")):
            if actor_id not in actor_ids:
                actor_ids.append(actor_id)

    event_map: Dict[str, Dict[str, Any]] = {}
    scholarship_map: Dict[str, Dict[str, Any]] = {}
    actor_map: Dict[str, Dict[str, Any]] = {}

    if event_ids:
        try:
            ev_res = (
                sb.table("events")
                .select("id, event_name, banner_url, mobile_banner_url, is_hackathon")
                .in_("id", event_ids)
                .execute()
            )
            for row in ev_res.data or []:
                rid = str(row.get("id") or "")
                if rid:
                    event_map[rid] = row
        except Exception as ev_err:
            logger.debug(f"Notification event media hydration skipped: {ev_err}")

    if scholarship_ids:
        try:
            sc_res = (
                sb.table("scholarships")
                .select("id, name, image_url")
                .in_("id", scholarship_ids)
                .execute()
            )
            for row in sc_res.data or []:
                rid = str(row.get("id") or "")
                if rid:
                    scholarship_map[rid] = row
        except Exception as sc_err:
            logger.debug(f"Notification scholarship media hydration skipped: {sc_err}")

    if actor_ids:
        try:
            ac_res = (
                sb.table("profiles")
                .select("id, full_name, avatar_url")
                .in_("id", actor_ids)
                .execute()
            )
            for row in ac_res.data or []:
                rid = str(row.get("id") or "")
                if rid:
                    actor_map[rid] = row
        except Exception as ac_err:
            logger.debug(f"Notification actor avatar hydration skipped: {ac_err}")

    for item in items:
        meta = item.get("metadata") or {}
        ntype = str(item.get("type") or "")

        if (ntype == NotificationType.EVENT.value or meta.get("source_type") == "event") and not meta.get("image_url"):
            eid = _extract_source_id(item, "eventId")
            ev = event_map.get(eid)
            if ev:
                img = (ev.get("banner_url") or ev.get("mobile_banner_url") or "").strip()
                if img:
                    meta["image_url"] = img
                if ev.get("is_hackathon") is not None:
                    meta["is_hackathon"] = bool(ev.get("is_hackathon"))
                if ev.get("event_name") and not meta.get("event_name"):
                    meta["event_name"] = ev.get("event_name")

        if (ntype == NotificationType.SCHOLARSHIP.value or meta.get("source_type") == "scholarship") and not meta.get("image_url"):
            sid = _extract_source_id(item, "scholarshipId")
            sc = scholarship_map.get(sid)
            if sc and (sc.get("image_url") or "").strip():
                meta["image_url"] = str(sc["image_url"]).strip()

        actor_id = str(
            meta.get("viewer_id") or meta.get("follower_id") or meta.get("sender_id") or ""
        ).strip()
        if actor_id and actor_id in actor_map:
            arow = actor_map[actor_id]
            if (arow.get("avatar_url") or "").strip():
                meta.setdefault("actor_avatar_url", str(arow["avatar_url"]).strip())
                if ntype == NotificationType.PROFILE_VIEW.value:
                    meta.setdefault("viewer_avatar_url", str(arow["avatar_url"]).strip())
            if (arow.get("full_name") or "").strip():
                meta.setdefault("actor_name", str(arow["full_name"]).strip())


def get_user_notifications(
    user_id: str,
    limit: int = 50,
    offset: int = 0,
    unread_only: bool = False,
) -> Dict[str, Any]:
    """Fetches user notifications with pagination, real media hydration, and unread counts."""
    sb = get_supabase()
    if not sb:
        return {"total": 0, "unread_count": 0, "notifications": []}

    try:
        # 1. Total unread count
        unread_res = (
            sb.table("notifications")
            .select("id", count="exact")
            .eq("user_id", user_id)
            .eq("is_read", False)
            .execute()
        )
        unread_count = unread_res.count if unread_res.count is not None else 0

        # 2. Notification items query
        query = (
            sb.table("notifications")
            .select("*", count="exact")
            .eq("user_id", user_id)
        )
        if unread_only:
            query = query.eq("is_read", False)

        res = (
            query.order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )

        items = res.data or []
        _hydrate_notification_media(sb, items)
        total = res.count if res.count is not None else len(items)

        return {
            "total": total,
            "unread_count": unread_count,
            "notifications": items,
        }
    except Exception as e:
        logger.error(f"Failed to fetch notifications for user {user_id}: {e}")
        return {"total": 0, "unread_count": 0, "notifications": []}


def mark_notification_as_read(user_id: str, notification_id: str) -> bool:
    """Marks a single notification as read for the user."""
    sb = get_supabase()
    if not sb:
        return False

    try:
        sb.table("notifications").update({"is_read": True}).eq("id", notification_id).eq("user_id", user_id).execute()
        return True
    except Exception as e:
        logger.error(f"Failed to mark notification {notification_id} as read: {e}")
        return False


def mark_all_notifications_as_read(user_id: str) -> int:
    """Marks all unread notifications as read for the user."""
    sb = get_supabase()
    if not sb:
        return 0

    try:
        res = sb.table("notifications").update({"is_read": True}).eq("user_id", user_id).eq("is_read", False).execute()
        return len(res.data) if res.data else 0
    except Exception as e:
        logger.error(f"Failed to mark all notifications as read for {user_id}: {e}")
        return 0


def delete_notification(user_id: str, notification_id: str) -> bool:
    """Deletes a notification item."""
    sb = get_supabase()
    if not sb:
        return False

    try:
        sb.table("notifications").delete().eq("id", notification_id).eq("user_id", user_id).execute()
        return True
    except Exception as e:
        logger.error(f"Failed to delete notification {notification_id}: {e}")
        return False


# =====================================================================
# 5. DOMAIN EVENT TRIGGERS (EVENTS & SCHOLARSHIPS)
# =====================================================================

def notify_new_event(
    event_id: str,
    event_title: str,
    event_category: str = "Hackathons",
    custom_message: Optional[str] = None,
    image_url: Optional[str] = None,
    is_hackathon: Optional[bool] = None,
) -> int:
    """
    Triggered when an event transitions to PUBLISHED.
    Broadcasts notifications to users who have events_enabled = True, embedding event artwork.
    """
    sb = get_supabase()
    if not sb:
        return 0

    resolved_image = (image_url or "").strip()
    resolved_hackathon = is_hackathon
    if event_id and (not resolved_image or resolved_hackathon is None):
        try:
            ev_res = (
                sb.table("events")
                .select("banner_url, mobile_banner_url, is_hackathon")
                .eq("id", str(event_id))
                .limit(1)
                .execute()
            )
            ev_row = (ev_res.data or [{}])[0] or {}
            if not resolved_image:
                resolved_image = str(ev_row.get("banner_url") or ev_row.get("mobile_banner_url") or "").strip()
            if resolved_hackathon is None and ev_row.get("is_hackathon") is not None:
                resolved_hackathon = bool(ev_row.get("is_hackathon"))
        except Exception as lookup_err:
            logger.debug(f"Could not lookup event artwork for {event_id}: {lookup_err}")

    cat_lower = str(event_category).lower()
    if resolved_hackathon or "hackathon" in cat_lower:
        cat_label = "Hackathon"
    elif "workshop" in cat_lower:
        cat_label = "Workshop"
    elif "competition" in cat_lower:
        cat_label = "Competition"
    elif "conference" in cat_lower:
        cat_label = "Conference"
    elif "internship" in cat_lower:
        cat_label = "Internship"
    else:
        cat_label = "Event"

    title = f"New {cat_label} Added"
    body = custom_message or f"{event_title} is now available on SkillsCatalyst."
    url = f"/explore?tab=events&eventId={event_id}"

    # Query all users with active push subscriptions or who haven't disabled events (paginated)
    try:
        pref_res = sb.table("notification_preferences").select("user_id").eq("events_enabled", False).execute()
        disabled_uids = {r["user_id"] for r in (pref_res.data or [])}

        target_uids: List[str] = []
        page_size = 1000
        offset = 0
        while True:
            users_res = sb.table("profiles").select("id").range(offset, offset + page_size - 1).execute()
            batch_rows = users_res.data or []
            for r in batch_rows:
                uid = r.get("id")
                if uid and uid not in disabled_uids:
                    target_uids.append(uid)
            if len(batch_rows) < page_size:
                break
            offset += page_size

        meta: Dict[str, Any] = {
            "source_type": "event",
            "source_id": str(event_id),
            "category": event_category,
        }
        if resolved_image:
            meta["image_url"] = resolved_image
        if resolved_hackathon is not None:
            meta["is_hackathon"] = bool(resolved_hackathon)

        logger.info(f"Broadcasting event notification '{event_title}' to {len(target_uids)} users...")
        return send_bulk_notifications(
            user_ids=target_uids,
            notification_type=NotificationType.EVENT.value,
            title=title,
            body=body,
            url=url,
            metadata=meta,
            check_preferences=False,
        )
    except Exception as e:
        logger.error(f"Failed to dispatch event notification for event {event_id}: {e}")
        return 0


def notify_new_scholarship(
    scholarship_id: str,
    scholarship_title: str,
    scholarship_data: Optional[Dict[str, Any]] = None,
) -> int:
    """
    Triggered when a scholarship transitions to PUBLISHED.
    Performs eligibility targeting if student profile fields match,
    otherwise broadcasts to all users with scholarships_enabled = True.
    """
    sb = get_supabase()
    if not sb:
        return 0

    title = "New Scholarship Available"
    body = f"{scholarship_title} is now available. Check your eligibility."
    url = f"/explore?tab=scholarships&scholarshipId={scholarship_id}"

    try:
        # Find users who disabled scholarships
        pref_res = sb.table("notification_preferences").select("user_id").eq("scholarships_enabled", False).execute()
        disabled_uids = {r["user_id"] for r in (pref_res.data or [])}

        eligible_uids = []
        page_size = 1000
        offset = 0
        while True:
            profiles_res = (
                sb.table("profiles")
                .select("id, branch, graduation_year, gender, category")
                .range(offset, offset + page_size - 1)
                .execute()
            )
            candidates = profiles_res.data or []
            for p in candidates:
                uid = p.get("id")
                if not uid or uid in disabled_uids:
                    continue

                # Personalized eligibility filtering if scholarship criteria specified
                if scholarship_data:
                    req_branches = scholarship_data.get("eligible_branches") or []
                    if req_branches and p.get("branch") and p.get("branch") not in req_branches:
                        continue
                    req_years = scholarship_data.get("eligible_graduation_years") or []
                    if req_years and p.get("graduation_year") and p.get("graduation_year") not in req_years:
                        continue
                    req_gender = scholarship_data.get("eligible_gender")
                    if req_gender and p.get("gender") and p.get("gender").lower() != req_gender.lower():
                        continue

                eligible_uids.append(uid)
            if len(candidates) < page_size:
                break
            offset += page_size

        meta: Dict[str, Any] = {
            "source_type": "scholarship",
            "source_id": str(scholarship_id),
        }
        sc_img = str((scholarship_data or {}).get("image_url") or "").strip()
        if sc_img:
            meta["image_url"] = sc_img

        logger.info(f"Broadcasting scholarship notification '{scholarship_title}' to {len(eligible_uids)} eligible users...")
        return send_bulk_notifications(
            user_ids=eligible_uids,
            notification_type=NotificationType.SCHOLARSHIP.value,
            title=title,
            body=body,
            url=url,
            metadata=meta,
            check_preferences=False,
        )
    except Exception as e:
        logger.error(f"Failed to dispatch scholarship notification for {scholarship_id}: {e}")
        return 0


# =====================================================================
# 6. STREAK SCHEDULER & AT-RISK REMINDERS
# =====================================================================

def process_streak_reminders(target_date_str: Optional[str] = None) -> Dict[str, Any]:
    """
    Daily streak reminder job:
    1. Acquires a Redis lock for target_date_str to prevent duplicate execution.
    2. Identifies learners whose streak is at risk (streak_days > 0 and last_login_date < today).
    3. Identifies milestone achievements (e.g. 7, 14, 30, 50, 100 days).
    4. Sends Web Push and in-app notifications with deduplication.
    """
    today_str = target_date_str or get_current_date_str()
    redis_client = get_redis_client()

    # Redis distributed lock to guarantee idempotent execution
    lock_key = f"lock:streak_scheduler:{today_str}"
    if redis_client:
        try:
            # Lock for 20 hours so scheduled workers only fire once per IST day
            acquired = redis_client.set(lock_key, "running", nx=True, ex=72000)
            if not acquired:
                logger.info(f"Streak scheduler for {today_str} is already running or ran recently. Skipping duplicate execution.")
                return {"status": "skipped", "message": f"Job already ran for {today_str}"}
        except Exception as e:
            logger.warning(f"Redis lock attempt failed: {e}. Proceeding with DB checks.")

    sb = get_supabase()
    if not sb:
        return {"status": "error", "message": "Supabase client unavailable"}

    reminders_sent = 0
    milestones_sent = 0
    today_date = parse_calendar_date(today_str)

    try:
        # Fetch users with active streak (schema-resilient across extended & base user_progress)
        learners = []
        for cols in (
            "user_id, streak_days, last_login_date, streak_freezes, last_freeze_date",
            "user_id, streak_days, last_login_date",
        ):
            try:
                progress_res = sb.table("user_progress").select(cols).gt("streak_days", 0).execute()
                learners = progress_res.data or []
                break
            except Exception as col_err:
                if "streak_freezes" in cols and is_missing_schema_column_error(col_err):
                    continue
                raise

        for learner in learners:
            user_id = learner.get("user_id")
            streak_days = int(learner.get("streak_days") or 0)
            last_login = str(learner.get("last_login_date") or "").strip()

            if not user_id or streak_days <= 0:
                continue

            state = evaluate_streak_reminder_state(
                streak_days=streak_days,
                last_login_date=last_login,
                streak_freezes=learner.get("streak_freezes"),
                last_freeze_date=learner.get("last_freeze_date"),
                today=today_date,
            )

            if state == "completed_today":
                # Check for milestone congratulations if completed today
                if streak_days in STREAK_MILESTONES:
                    m_title = f"{streak_days}-Day Streak!"
                    m_body = f"You've checked in and maintained your streak for {streak_days} consecutive days."
                    res = send_notification(
                        user_id=user_id,
                        notification_type=NotificationType.STREAK.value,
                        title=m_title,
                        body=m_body,
                        url="/dashboard",
                        metadata={
                            "source_type": "streak_milestone",
                            "milestone_day": streak_days,
                            "streak_date": today_str,
                        },
                        check_preferences=True,
                    )
                    if res:
                        milestones_sent += 1
                continue

            if state == "expired":
                continue

            if state == "freeze_protected":
                title = f"Streak Freeze protecting your {streak_days}-day streak"
                body = "You missed yesterday — check in today to keep your streak alive!"
            else:
                title = f"Your {streak_days}-day streak is at risk"
                body = "Check in today before midnight IST to keep your streak alive."

            res = send_notification(
                user_id=user_id,
                notification_type=NotificationType.STREAK.value,
                title=title,
                body=body,
                url="/dashboard",
                metadata={
                    "source_type": "streak_at_risk",
                    "streak_days": streak_days,
                    "streak_date": today_str,
                },
                check_preferences=True,
            )
            if res:
                reminders_sent += 1

        logger.info(f"Streak scheduler completed for {today_str}: {reminders_sent} at-risk reminders, {milestones_sent} milestones sent.")
        return {
            "status": "success",
            "date": today_str,
            "reminders_sent": reminders_sent,
            "milestones_sent": milestones_sent,
            "total_evaluated": len(learners),
        }
    except Exception as e:
        logger.error(f"Error in streak reminder job: {e}")
        return {"status": "error", "message": str(e)}
