"""
backend/services/subscription_service.py
Centralized Subscription and Feature Entitlement service for SkillsCatalyst.
Authoritative source for resolving commercial plans, expiry states, and feature permissions.
Phase: Payments Phase 1 — Subscription + Entitlement Foundation
"""

import logging
import threading
import time
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List, Tuple, Union

from backend.services.supabase_service import get_supabase
from backend.services.auth_service import is_valid_uuid
from backend.models.subscription import (
    PlanCode,
    SubscriptionStatus,
    AccessLevel,
    FeatureKey,
    SubscriptionPlanDTO,
    EntitlementDetailDTO,
    MySubscriptionResponse,
    DEFAULT_CANONICAL_PLANS,
    DEFAULT_FREE_ENTITLEMENTS,
    DEFAULT_PREMIUM_ENTITLEMENTS,
)
from backend.services.cache_service import (
    get_cached_user_subscription,
    set_cached_user_subscription,
    invalidate_user_subscription,
    get_json,
    set_json,
    delete_key,
    delete_pattern,
    get_redis_client,
    run_singleflight,
)

logger = logging.getLogger(__name__)

_PLAN_CACHE_LOCK = threading.Lock()
_PLAN_ENTITLEMENTS_REDIS_PREFIX = "plan:entitlements:v1:"
_PAYMENT_SYNC_COOLDOWN_SEC = 120

logger = logging.getLogger(__name__)


def _parse_timestamp(val: Any) -> Optional[datetime]:
    """Safely parse Supabase timestamp string into UTC datetime using standard library."""
    if not val:
        return None
    if isinstance(val, datetime):
        if val.tzinfo is None:
            return val.replace(tzinfo=timezone.utc)
        return val
    try:
        clean_val = str(val).strip().replace("Z", "+00:00")
        dt = datetime.fromisoformat(clean_val)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception as e:
        logger.warning(f"Error parsing timestamp {val}: {e}")
        return None


# In-memory thread-safe cache for static plan tier entitlements (keyed by plan_code, TTL: 300s)
_PLAN_ENTITLEMENTS_CACHE: Dict[str, Tuple[float, Dict[str, EntitlementDetailDTO]]] = {}
_PLAN_ENTITLEMENTS_CACHE_TTL = 300.0  # 5 minutes


class SubscriptionService:
    """
    Central service for fetching commercial subscription plans, checking active user subscriptions,
    evaluating time-based expiry and grace periods, and resolving 7-feature entitlement gates.
    """

    @staticmethod
    def get_active_plans() -> List[SubscriptionPlanDTO]:
        """
        Fetches all active subscription plans from database, ordered by price.
        Falls back cleanly to canonical in-memory plans if database connection is unavailable.
        """
        sb = get_supabase()
        if sb:
            try:
                res = (
                    sb.from_("subscription_plans")
                    .select("*")
                    .eq("is_active", True)
                    .order("price_in_paise", desc=False)
                    .execute()
                )
                if res.data and len(res.data) > 0:
                    plans = []
                    for row in res.data:
                        raw_code = row["code"]
                        plans.append(
                            SubscriptionPlanDTO(
                                id=str(row["id"]),
                                code=raw_code,
                                name=str(row["name"]),
                                description=row.get("description"),
                                price_in_paise=int(row["price_in_paise"]),
                                currency=str(row.get("currency", "INR")),
                                duration_days=row.get("duration_days"),
                                is_active=bool(row.get("is_active", True)),
                            )
                        )
                    return plans
            except Exception as e:
                logger.warning(f"Failed to fetch subscription_plans from DB, using canonical fallback: {e}")

        return DEFAULT_CANONICAL_PLANS

    @staticmethod
    def get_plan_by_code(code: str) -> Optional[SubscriptionPlanDTO]:
        """Looks up a specific plan by code, either from DB or canonical defaults."""
        plans = SubscriptionService.get_active_plans()
        for p in plans:
            p_code = p.code.value if hasattr(p.code, "value") else str(p.code)
            if p_code == code:
                return p
        return None

    @staticmethod
    def get_user_subscription_record(user_id: str) -> Optional[Dict[str, Any]]:
        """
        Queries raw user subscription records from Supabase, prioritizing active or recent subscriptions.
        Guards against non-UUID / guest identifiers to prevent 22P02 database errors.
        """
        if not user_id or not is_valid_uuid(user_id):
            return None

        sb = get_supabase()
        if not sb:
            return None

        try:
            res = (
                sb.from_("user_subscriptions")
                .select("*, subscription_plans(*)")
                .eq("user_id", user_id)
                .order("created_at", desc=True)
                .execute()
            )
            rows = res.data or []
            if not rows:
                return None

            # Look for active or cancelled subscriptions with future or null expiry first
            now = datetime.now(timezone.utc)
            for row in rows:
                st = row.get("status")
                exp = _parse_timestamp(row.get("expires_at"))
                if st in ("active", "cancelled"):
                    if exp is None or exp > now:
                        return row

            # If no currently valid row found, return the most recent subscription row
            return rows[0]
        except Exception as e:
            logger.warning(f"Error querying user_subscriptions for {user_id}: {e}")
            return None

    @staticmethod
    def resolve_effective_subscription(user_id: str) -> Dict[str, Any]:
        """
        Authoritative calculation of effective plan, status, and premium flag:
        - Checks Redis cache first (TTL 10m) for accelerated response.
        - On cache miss, queries authoritative Supabase user_subscriptions table.
        - Caches minimal resolved state in Redis before returning.
        - If Redis is unavailable, cleanly falls through to Supabase without failing.
        """
        if not user_id or not is_valid_uuid(user_id):
            return {
                "plan": PlanCode.FREE,
                "status": SubscriptionStatus.ACTIVE,
                "is_premium": False,
                "started_at": None,
                "expires_at": None,
                "cancelled_at": None,
                "raw_sub": None,
            }

        # 1. Check Redis Cache
        try:
            cached = get_cached_user_subscription(user_id)
            if cached and isinstance(cached, dict):
                try:
                    p_code = PlanCode(cached.get("plan", "free"))
                except Exception:
                    p_code = PlanCode.FREE
                try:
                    s_enum = SubscriptionStatus(cached.get("status", "active"))
                except Exception:
                    s_enum = SubscriptionStatus.ACTIVE
                cached_exp = _parse_timestamp(cached.get("expires_at"))
                # If cached subscription has expired, bypass cache to authoritatively check for renewals
                if cached_exp and cached_exp <= datetime.now(timezone.utc):
                    logger.debug(f"Cached subscription for {user_id} is expired; bypassing cache to verify renewal in DB.")
                else:
                    return {
                        "plan": p_code,
                        "status": s_enum,
                        "is_premium": bool(cached.get("is_premium", False)),
                        "started_at": _parse_timestamp(cached.get("started_at")),
                        "expires_at": cached_exp,
                        "cancelled_at": _parse_timestamp(cached.get("cancelled_at")),
                        "raw_sub": None,
                    }
        except Exception as cache_err:
            logger.warning(f"Error reading subscription cache for {user_id}: {cache_err}")

        # 2. Authoritative Supabase Lookup (coalesced per user_id to avoid concurrent storm)
        def _resolve_from_db() -> Dict[str, Any]:
            # Re-check cache once inside singleflight in case previous flight populated it
            try:
                cached_inner = get_cached_user_subscription(user_id)
                if cached_inner and isinstance(cached_inner, dict):
                    try:
                        p_code = PlanCode(cached_inner.get("plan", "free"))
                    except Exception:
                        p_code = PlanCode.FREE
                    try:
                        s_enum = SubscriptionStatus(cached_inner.get("status", "active"))
                    except Exception:
                        s_enum = SubscriptionStatus.ACTIVE
                    cached_exp_inner = _parse_timestamp(cached_inner.get("expires_at"))
                    if not (cached_exp_inner and cached_exp_inner <= datetime.now(timezone.utc)):
                        return {
                            "plan": p_code,
                            "status": s_enum,
                            "is_premium": bool(cached_inner.get("is_premium", False)),
                            "started_at": _parse_timestamp(cached_inner.get("started_at")),
                            "expires_at": cached_exp_inner,
                            "cancelled_at": _parse_timestamp(cached_inner.get("cancelled_at")),
                            "raw_sub": None,
                        }
            except Exception:
                pass

            sub = SubscriptionService.get_user_subscription_record(user_id)
            now = datetime.now(timezone.utc)

            # Throttle passive out-of-band PhonePe reconciliation across workers via cooldown key
            if not sub or (sub.get("expires_at") and (_parse_timestamp(sub.get("expires_at")) or now) <= now):
                sync_cooldown_key = f"payment:sync_cooldown:v1:{user_id}"
                if not get_json(sync_cooldown_key):
                    set_json(sync_cooldown_key, True, ttl_seconds=_PAYMENT_SYNC_COOLDOWN_SEC)
                    try:
                        from backend.services.payment_service import PaymentService
                        if PaymentService.sync_pending_user_payments(user_id):
                            sub = SubscriptionService.get_user_subscription_record(user_id)
                    except Exception as sync_err:
                        logger.debug(f"Pending payment sync error for {user_id}: {sync_err}")

            if not sub:
                result = {
                    "plan": PlanCode.FREE,
                    "status": SubscriptionStatus.ACTIVE,
                    "is_premium": False,
                    "started_at": None,
                    "expires_at": None,
                    "cancelled_at": None,
                    "raw_sub": None,
                }
                try:
                    set_cached_user_subscription(user_id, result)
                except Exception as cache_err:
                    logger.warning(f"Error caching subscription for {user_id}: {cache_err}")
                return result

            status_str = str(sub.get("status", "expired")).lower()
            started_at = _parse_timestamp(sub.get("started_at"))
            expires_at = _parse_timestamp(sub.get("expires_at"))
            cancelled_at = _parse_timestamp(sub.get("cancelled_at"))

            plan_rel = sub.get("subscription_plans") or {}
            plan_code_str = str(plan_rel.get("code") or "free").strip().lower()
            try:
                stored_plan_code: Union[PlanCode, str] = PlanCode(plan_code_str)
            except ValueError:
                stored_plan_code = plan_code_str

            # Case 1: Free plan row
            if stored_plan_code == PlanCode.FREE or stored_plan_code == "free":
                result = {
                    "plan": PlanCode.FREE,
                    "status": SubscriptionStatus.ACTIVE,
                    "is_premium": False,
                    "started_at": started_at,
                    "expires_at": None,
                    "cancelled_at": None,
                    "raw_sub": sub,
                }

            # Case 2: Active or Cancelled with Future Expiry
            else:
                is_unexpired = expires_at is None or expires_at > now
                if status_str == "active":
                    if is_unexpired:
                        result = {
                            "plan": stored_plan_code,
                            "status": SubscriptionStatus.ACTIVE,
                            "is_premium": True,
                            "started_at": started_at,
                            "expires_at": expires_at,
                            "cancelled_at": None,
                            "raw_sub": sub,
                        }
                    else:
                        result = {
                            "plan": PlanCode.FREE,
                            "status": SubscriptionStatus.EXPIRED,
                            "is_premium": False,
                            "started_at": started_at,
                            "expires_at": expires_at,
                            "cancelled_at": None,
                            "raw_sub": sub,
                        }
                elif status_str == "cancelled":
                    if is_unexpired:
                        result = {
                            "plan": stored_plan_code,
                            "status": SubscriptionStatus.CANCELLED,
                            "is_premium": True,
                            "started_at": started_at,
                            "expires_at": expires_at,
                            "cancelled_at": cancelled_at,
                            "raw_sub": sub,
                        }
                    else:
                        result = {
                            "plan": PlanCode.FREE,
                            "status": SubscriptionStatus.EXPIRED,
                            "is_premium": False,
                            "started_at": started_at,
                            "expires_at": expires_at,
                            "cancelled_at": cancelled_at,
                            "raw_sub": sub,
                        }
                else:
                    result = {
                        "plan": PlanCode.FREE,
                        "status": SubscriptionStatus.EXPIRED,
                        "is_premium": False,
                        "started_at": started_at,
                        "expires_at": expires_at,
                        "cancelled_at": cancelled_at,
                        "raw_sub": sub,
                    }

            try:
                set_cached_user_subscription(user_id, result)
            except Exception as cache_err:
                logger.warning(f"Error caching subscription for {user_id}: {cache_err}")

            return result

        return run_singleflight(f"sub_resolve:{user_id}", _resolve_from_db)


    @staticmethod
    def get_effective_plan(user_id: str) -> Tuple[PlanCode, bool]:
        """Returns tuple of (effective_plan_code, is_premium)."""
        resolved = SubscriptionService.resolve_effective_subscription(user_id)
        return resolved["plan"], resolved["is_premium"]

    @staticmethod
    def invalidate_plan_entitlements_cache(plan_code: Optional[str] = None) -> None:
        """Clears cached plan entitlements across shared Redis and local memory immediately."""
        global _PLAN_ENTITLEMENTS_CACHE
        with _PLAN_CACHE_LOCK:
            if plan_code:
                _PLAN_ENTITLEMENTS_CACHE.pop(plan_code, None)
            else:
                _PLAN_ENTITLEMENTS_CACHE.clear()

        if plan_code:
            delete_key(f"{_PLAN_ENTITLEMENTS_REDIS_PREFIX}{str(plan_code).strip().lower()}")
        else:
            known_keys = [f"{_PLAN_ENTITLEMENTS_REDIS_PREFIX}{p.value}" for p in PlanCode]
            for rk in known_keys:
                delete_key(rk)
            delete_pattern(f"{_PLAN_ENTITLEMENTS_REDIS_PREFIX}*")

    @staticmethod
    def _serialize_entitlements(entitlements: Dict[str, EntitlementDetailDTO]) -> Dict[str, Dict[str, Any]]:
        return {
            fk: {
                "access": dto.access.value if hasattr(dto.access, "value") else str(dto.access),
                "limit": dto.limit,
            }
            for fk, dto in entitlements.items()
        }

    @staticmethod
    def _deserialize_entitlements(raw: Dict[str, Any]) -> Optional[Dict[str, EntitlementDetailDTO]]:
        if not isinstance(raw, dict) or not raw:
            return None
        try:
            out: Dict[str, EntitlementDetailDTO] = {}
            for fk, item in raw.items():
                if not isinstance(item, dict):
                    return None
                out[fk] = EntitlementDetailDTO(
                    access=AccessLevel(item.get("access", "none")),
                    limit=item.get("limit"),
                )
            return out
        except Exception:
            return None

    @staticmethod
    def get_user_entitlements(user_id: str) -> Dict[str, EntitlementDetailDTO]:
        """
        Returns full 7-feature entitlement dictionary based on user's effective plan.
        Uses shared Redis L2 cache + singleflight loader across workers (offline fallback only when Redis unreachable).
        """
        if not user_id or not is_valid_uuid(user_id):
            return {k: v.model_copy() for k, v in DEFAULT_FREE_ENTITLEMENTS.items()}

        plan_code, is_premium = SubscriptionService.get_effective_plan(user_id)
        plan_key = plan_code.value if hasattr(plan_code, "value") else str(plan_code)
        redis_key = f"{_PLAN_ENTITLEMENTS_REDIS_PREFIX}{plan_key}"

        # 1. Shared Redis cache (eliminates multi-worker split-brain)
        r = get_redis_client()
        if r is not None:
            cached_raw = get_json(redis_key)
            deserialized = SubscriptionService._deserialize_entitlements(cached_raw) if cached_raw else None
            if deserialized:
                return {k: v.model_copy() for k, v in deserialized.items()}
        else:
            now_mono = time.monotonic()
            with _PLAN_CACHE_LOCK:
                cached_local = _PLAN_ENTITLEMENTS_CACHE.get(plan_key)
                if cached_local and cached_local[0] > now_mono:
                    return {k: v.model_copy() for k, v in cached_local[1].items()}

        def _load_plan_entitlements() -> Dict[str, EntitlementDetailDTO]:
            now_mono = time.monotonic()
            sb = get_supabase()
            if sb:
                try:
                    res = (
                        sb.from_("plan_entitlements")
                        .select("feature_key, access_level, limit_value, subscription_plans!inner(code)")
                        .eq("subscription_plans.code", plan_key)
                        .execute()
                    )
                    if res.data and len(res.data) > 0:
                        entitlements: Dict[str, EntitlementDetailDTO] = {}
                        for row in res.data:
                            fk = row.get("feature_key")
                            if not fk:
                                continue
                            try:
                                acc = AccessLevel(row.get("access_level", "none"))
                            except Exception:
                                logger.warning(f"Invalid access_level '{row.get('access_level')}' for feature '{fk}', failing closed to none.")
                                acc = AccessLevel.NONE
                            lim = row.get("limit_value")
                            if isinstance(lim, int) and lim < 0:
                                lim = 0
                            canonical_base = DEFAULT_PREMIUM_ENTITLEMENTS if is_premium else DEFAULT_FREE_ENTITLEMENTS
                            if not is_premium and lim is None and fk in (FeatureKey.AI_MENTOR.value, FeatureKey.ROADMAPS.value):
                                lim = canonical_base[fk].limit
                            entitlements[fk] = EntitlementDetailDTO(access=acc, limit=lim)

                        canonical_base = DEFAULT_PREMIUM_ENTITLEMENTS if is_premium else DEFAULT_FREE_ENTITLEMENTS
                        for k in FeatureKey:
                            if k.value not in entitlements:
                                entitlements[k.value] = canonical_base[k.value].model_copy()

                        if get_redis_client() is not None:
                            set_json(
                                redis_key,
                                SubscriptionService._serialize_entitlements(entitlements),
                                ttl_seconds=int(_PLAN_ENTITLEMENTS_CACHE_TTL),
                            )
                        else:
                            with _PLAN_CACHE_LOCK:
                                _PLAN_ENTITLEMENTS_CACHE[plan_key] = (now_mono + _PLAN_ENTITLEMENTS_CACHE_TTL, entitlements)
                        return entitlements
                except Exception as e:
                    logger.warning(f"Failed to query plan_entitlements for {plan_key}: {e}")

            fallback = {k: v.model_copy() for k, v in (DEFAULT_PREMIUM_ENTITLEMENTS if is_premium else DEFAULT_FREE_ENTITLEMENTS).items()}
            if get_redis_client() is not None:
                set_json(
                    redis_key,
                    SubscriptionService._serialize_entitlements(fallback),
                    ttl_seconds=60,
                )
            else:
                with _PLAN_CACHE_LOCK:
                    _PLAN_ENTITLEMENTS_CACHE[plan_key] = (now_mono + 60.0, fallback)
            return fallback

        resolved_map = run_singleflight(f"plan_entitlements:{plan_key}", _load_plan_entitlements)
        return {k: v.model_copy() for k, v in resolved_map.items()}

    @staticmethod
    def has_feature_access(user_id: str, feature_key: str) -> bool:
        """
        Checks if the user has access to a specific feature (access_level != 'none').
        """
        entitlements = SubscriptionService.get_user_entitlements(user_id)
        ent = entitlements.get(feature_key)
        if not ent:
            return False
        return ent.access != AccessLevel.NONE

    @staticmethod
    def get_feature_limit(user_id: str, feature_key: str) -> Optional[int]:
        """
        Returns numeric cap for a feature or None if unrestricted.
        Fails safe: non-premium users with missing entitlements or NONE access receive 0.
        """
        _, is_premium = SubscriptionService.get_effective_plan(user_id)
        entitlements = SubscriptionService.get_user_entitlements(user_id)
        ent = entitlements.get(feature_key)
        if not ent:
            if is_premium:
                return None
            canon = DEFAULT_FREE_ENTITLEMENTS.get(feature_key)
            return canon.limit if (canon and canon.access != AccessLevel.NONE) else 0
        if not is_premium and ent.access == AccessLevel.NONE:
            return 0
        return ent.limit

    @staticmethod
    def get_my_subscription(user_id: str) -> MySubscriptionResponse:
        """
        Full payload for GET /api/subscriptions/me.
        """
        resolved = SubscriptionService.resolve_effective_subscription(user_id)
        entitlements = SubscriptionService.get_user_entitlements(user_id)

        return MySubscriptionResponse(
            plan=resolved["plan"],
            status=resolved["status"],
            is_premium=resolved["is_premium"],
            started_at=resolved["started_at"],
            expires_at=resolved["expires_at"],
            cancelled_at=resolved["cancelled_at"],
            entitlements=entitlements,
        )

    @staticmethod
    def activate_or_extend_subscription(
        user_id: str,
        plan_id: str,
        duration_days: int,
        provider: str = "phonepe",
        provider_event_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Activates or extends a user's subscription:
        - If user has an active premium period (expires_at > now), new duration is added to existing expires_at.
        - If user has no subscription or it is already expired, a fresh period starts from now.
        - Updates or inserts user_subscriptions row via Supabase service role.
        - Records immutable event in subscription_events.
        """
        from datetime import timedelta
        now = datetime.now(timezone.utc)
        existing = SubscriptionService.resolve_effective_subscription(user_id)

        is_currently_active = (
            existing["is_premium"]
            and existing.get("expires_at") is not None
            and existing["expires_at"] > now
        )

        if is_currently_active:
            started_at = existing.get("started_at") or now
            new_expires_at = existing["expires_at"] + timedelta(days=duration_days)
            is_extension = True
        else:
            started_at = now
            new_expires_at = now + timedelta(days=duration_days)
            is_extension = False

        sb = get_supabase()
        sub_id = None

        if sb:
            # 1. Idempotency Guard: Prevent double-extension if provider_event_id was already processed
            if provider_event_id:
                try:
                    chk = (
                        sb.from_("subscription_events")
                        .select("id, subscription_id, metadata")
                        .eq("provider_event_id", provider_event_id)
                        .limit(1)
                        .execute()
                    )
                    if chk.data and len(chk.data) > 0:
                        ev = chk.data[0]
                        logger.info(
                            f"Subscription event {provider_event_id} already applied. "
                            "Returning existing subscription without duplicate extension."
                        )
                        meta = ev.get("metadata") or {}
                        recorded_expiry = _parse_timestamp(meta.get("expires_at"))
                        return {
                            "subscription_id": ev.get("subscription_id"),
                            "started_at": existing.get("started_at") or now,
                            "expires_at": recorded_expiry or existing.get("expires_at") or now,
                            "is_extension": meta.get("is_extension", False),
                            "status": SubscriptionStatus.ACTIVE,
                        }
                except Exception as chk_err:
                    logger.warning(f"Error checking duplicate provider_event_id in subscription_events: {chk_err}")

            try:
                # Check for existing user_subscriptions row to update or insert
                existing_rows = (
                    sb.from_("user_subscriptions")
                    .select("id, status")
                    .eq("user_id", user_id)
                    .order("created_at", desc=True)
                    .limit(1)
                    .execute()
                )
                rows = existing_rows.data or []
                if rows:
                    sub_id = rows[0]["id"]
                    sb.from_("user_subscriptions").update({
                        "plan_id": plan_id,
                        "status": "active",
                        "started_at": started_at.isoformat(),
                        "expires_at": new_expires_at.isoformat(),
                        "cancelled_at": None,
                        "updated_at": now.isoformat(),
                    }).eq("id", sub_id).execute()
                else:
                    insert_res = sb.from_("user_subscriptions").insert({
                        "user_id": user_id,
                        "plan_id": plan_id,
                        "status": "active",
                        "started_at": started_at.isoformat(),
                        "expires_at": new_expires_at.isoformat(),
                        "cancelled_at": None,
                    }).execute()
                    if insert_res.data and len(insert_res.data) > 0:
                        sub_id = insert_res.data[0]["id"]

                # Audit event logging (idempotent on provider_event_id)
                event_type = "subscription_updated" if is_extension else "subscription_activated"
                try:
                    already_recorded = False
                    if provider_event_id:
                        try:
                            chk = sb.from_("subscription_events").select("id").eq("provider_event_id", provider_event_id).limit(1).execute()
                            if chk.data and len(chk.data) > 0:
                                already_recorded = True
                                logger.info(f"Subscription event already recorded for provider_event_id {provider_event_id}")
                        except Exception:
                            pass

                    if not already_recorded:
                        sb.from_("subscription_events").insert({
                            "user_id": user_id,
                            "subscription_id": sub_id,
                            "event_type": event_type,
                            "provider": provider,
                            "provider_event_id": provider_event_id,
                            "metadata": {
                                "plan_id": plan_id,
                                "duration_days": duration_days,
                                "is_extension": is_extension,
                                "expires_at": new_expires_at.isoformat(),
                            },
                        }).execute()
                except Exception as evt_err:
                    if "uq_subscription_events_provider_event_id" in str(evt_err) or "duplicate key" in str(evt_err):
                        logger.info(f"Duplicate subscription event ignored for provider_event_id {provider_event_id}")
                    else:
                        logger.warning(f"Failed to record subscription event: {evt_err}")

                # Invalidate Redis cache on DB write
                try:
                    invalidate_user_subscription(user_id)
                except Exception as inv_err:
                    logger.warning(f"Failed to invalidate subscription cache for {user_id}: {inv_err}")
            except Exception as e:
                logger.error(f"Failed to persist subscription activation for user {user_id}: {e}", exc_info=True)

        return {
            "subscription_id": sub_id,
            "started_at": started_at,
            "expires_at": new_expires_at,
            "is_extension": is_extension,
            "status": SubscriptionStatus.ACTIVE,
        }
