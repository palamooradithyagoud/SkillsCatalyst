"""
backend/services/social_service.py
Peer learning social graph, allowlisted public profiles, discovery,
privacy settings, and daily streak nudges.

Security & Performance Guarantees:
- Explicit column projections only (zero `select("*")`; PII like email/phone never leaves Postgres).
- Escaped ILIKE patterns on username and discovery search queries.
- Batched `.in_(...)` enrichment for follow graphs, XP, streaks, and solved stats (zero N+1 queries).
- Strict HTTP/HTTPS URL sanitization for external project, coding, and playlist links.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
import logging
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

from fastapi import HTTPException, status

from backend.models.notification import NotificationType
from backend.models.social import (
    DiscoverPeersResponse,
    FollowActionResponse,
    FriendsListResponse,
    NudgeResponse,
    PublicCodingProfileItem,
    PublicFocusDayItem,
    PublicMutualPreview,
    PublicProfileDetail,
    PublicProfileIdentity,
    PublicProjectItem,
    PublicSavedPlaylistItem,
    PublicStatsSummary,
    PublicUserSummary,
    RecommendedPeerItem,
    RecommendedPeersResponse,
    SkillMatchSummary,
    SocialPrivacySettings,
    SocialPrivacyUpdateRequest,
    SocialRelationship,
    SolvedBreakdown,
)
from backend.services.auth_service import is_valid_uuid
from backend.services.cache_service import (
    delete_many,
    delete_pattern,
    get_json,
    log_cache_event,
    run_singleflight,
    set_json,
)
from backend.services.notification_service import send_notification
from backend.services.prep_activity_service import (
    aggregate_prep_focus_days,
    resolve_prep_category_bucket,
)
from backend.services.streak_service import (
    is_missing_schema_column_error,
    resolve_effective_streak,
)
from backend.services.supabase_service import get_supabase


def _fetch_single_progress_safe(sb: Any, target_id: str) -> List[Dict[str, Any]]:
    """Reads user_progress for a single public profile safely across migrated and unmigrated DBs."""
    for cols in (
        "streak_days, last_login_date, streak_freezes, last_freeze_date, total_xp, level, problems_solved",
        "streak_days, last_login_date, total_xp, level, problems_solved",
    ):
        try:
            res = (
                sb.table("user_progress")
                .select(cols)
                .eq("user_id", target_id)
                .limit(1)
                .execute()
            )
            return res.data or []
        except Exception as err:
            if "streak_freezes" in cols and is_missing_schema_column_error(err):
                continue
            raise
    return []
from backend.services.validation_service import (
    derive_display_handle,
    normalize_username,
    validate_username,
)

logger = logging.getLogger("skillscatalyst.social")

_SOCIAL_EXECUTOR = ThreadPoolExecutor(max_workers=24, thread_name_prefix="social_db")

_SOCIAL_HUB_CACHE_TTL = 30
_SOCIAL_RECS_CACHE_TTL = 60
_PREP_TAXONOMY_CACHE_TTL = 900


def _is_real_supabase(sb) -> bool:
    """True only for real Supabase clients so in-memory/mock unit tests never bleed Redis state."""
    return getattr(type(sb), "__module__", "").startswith("supabase")


def _invalidate_social_caches(
    viewer_id: str,
    target_user_id: Optional[str] = None,
    clear_public: bool = False,
) -> None:
    """Clears user-scoped social Redis caches immediately after follow/privacy mutations."""
    try:
        keys = [f"social:hub:v1:{viewer_id}"]
        if target_user_id:
            keys.append(f"social:hub:v1:{target_user_id}")
        delete_many(keys)
        delete_pattern(f"social:recs:v1:{viewer_id}:*")
        delete_pattern(f"social:discover:v1:{viewer_id}:*")
        if clear_public:
            delete_pattern("social:discover:v1:*")
            delete_pattern("social:recs:v1:*")
    except Exception as cache_err:
        logger.debug(f"[SOCIAL] Cache invalidation skipped safely: {cache_err}")

# Explicit public allowlist for profiles (excludes email, phone, gender, role)
_PUBLIC_PROFILE_COLS_WITH_PRIVACY = (
    "id, username, full_name, headline, avatar_url, college, city, state, country, about, "
    "is_public, show_saved_playlists, show_coding_stats, show_practice_stats"
)
_PUBLIC_PROFILE_COLS_BASE = (
    "id, username, full_name, headline, avatar_url, college, city, state, country, about"
)

_CODING_PLATFORMS: Tuple[Tuple[str, str, str], ...] = (
    ("leetcode", "LeetCode", "leetcode_url"),
    ("github", "GitHub", "github_url"),
    ("codeforces", "Codeforces", "codeforces_url"),
    ("codechef", "CodeChef", "codechef_url"),
    ("geeksforgeeks", "GeeksforGeeks", "geeksforgeeks_url"),
    ("hackerrank", "HackerRank", "hackerrank_url"),
)

_SAFE_METRIC_KEYS = frozenset(
    {
        "total_solved",
        "easy_solved",
        "medium_solved",
        "hard_solved",
        "ranking",
        "rating",
        "max_rating",
        "rank",
        "stars",
        "repos",
        "followers",
        "public_repos",
        "contributions",
        "badges",
        "score",
        "streak",
    }
)


def _escape_ilike(value: str) -> str:
    """Escapes SQL LIKE/ILIKE metacharacters safely before parameterized filtering."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _safe_http_url(raw: Optional[str]) -> str:
    """Returns trimmed http/https URL or empty string to block unsafe URI schemes."""
    val = (raw or "").strip()
    if val.startswith("https://") or val.startswith("http://"):
        return val
    return ""


def _compute_initials(name: Optional[str]) -> str:
    """Generates crisp 1-2 letter uppercase initials from a display name."""
    parts = [p for p in str(name or "").strip().split() if p]
    if len(parts) >= 2:
        return (parts[0][0] + parts[-1][0]).upper()
    if parts:
        return parts[0][:2].upper()
    return "SC"


def _is_schema_missing_err(err: Exception, identifier: Optional[str] = None) -> bool:
    """Detects PostgREST/Postgres missing-column or missing-relation schema drift."""
    msg = str(err).lower()
    is_schema = any(
        kw in msg
        for kw in ("pgrst204", "pgrst205", "does not exist", "schema cache", "undefined_column")
    )
    if not is_schema:
        return False
    return identifier is None or identifier.lower() in msg


def _run_parallel(tasks: Dict[str, Callable[[], Any]], timeout: float = 5.0) -> Dict[str, Any]:
    """Executes independent Supabase lookups concurrently without blocking callers sequentially."""
    results: Dict[str, Any] = {}
    futures = {_SOCIAL_EXECUTOR.submit(fn): key for key, fn in tasks.items()}
    try:
        for fut in as_completed(futures, timeout=timeout):
            key = futures[fut]
            try:
                results[key] = fut.result()
            except Exception as err:
                logger.debug(f"[SOCIAL] Parallel subtask '{key}' degraded safely: {err}")
                results[key] = None
    except TimeoutError:
        for fut, key in futures.items():
            if key not in results:
                results[key] = None
                fut.cancel()
    return results


def _require_supabase():
    """Returns Supabase service client or raises consistent 503 error."""
    sb = get_supabase()
    if not sb:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection unavailable.",
        )
    return sb


def _extract_privacy(row: Dict[str, Any]) -> SocialPrivacySettings:
    """Normalizes privacy flags safely with permissive defaults when columns are absent."""
    return SocialPrivacySettings(
        is_public=bool(row.get("is_public", True)),
        show_saved_playlists=bool(row.get("show_saved_playlists", True)),
        show_coding_stats=bool(row.get("show_coding_stats", True)),
        show_practice_stats=bool(row.get("show_practice_stats", True)),
    )


def _fetch_profile_rows_by_filter(
    sb,
    build_query: Callable[[str], Any],
) -> List[Dict[str, Any]]:
    """Queries public profile columns with graceful fallback if privacy migration is pending."""
    try:
        res = build_query(_PUBLIC_PROFILE_COLS_WITH_PRIVACY).execute()
        return res.data or []
    except Exception as err:
        if _is_schema_missing_err(err, "is_public") or _is_schema_missing_err(err, "show_saved_playlists"):
            res = build_query(_PUBLIC_PROFILE_COLS_BASE).execute()
            return res.data or []
        raise


def _fetch_follow_edges(sb, user_ids: Optional[List[str]] = None, limit: int = 1000) -> Tuple[List[str], List[str], Dict[str, Set[str]], Dict[str, Set[str]]]:
    """
    Fetches outgoing and incoming follow edges relevant to `user_ids` in parallel (zero sequential hops).
    """
    following_map: Dict[str, Set[str]] = {}
    followers_map: Dict[str, Set[str]] = {}
    ordered_following: List[str] = []
    ordered_followers: List[str] = []

    if not user_ids:
        return ordered_following, ordered_followers, following_map, followers_map

    def _fetch_out():
        return (
            sb.table("user_follows")
            .select("follower_id, following_id, created_at")
            .in_("follower_id", user_ids)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
            .data
            or []
        )

    def _fetch_in():
        return (
            sb.table("user_follows")
            .select("follower_id, following_id, created_at")
            .in_("following_id", user_ids)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
            .data
            or []
        )

    try:
        fetched = _run_parallel({"out": _fetch_out, "in": _fetch_in})
        for edge in fetched.get("out") or []:
            fid, tid = edge.get("follower_id"), edge.get("following_id")
            if fid and tid:
                following_map.setdefault(fid, set()).add(tid)
                if len(user_ids) == 1 and fid == user_ids[0]:
                    ordered_following.append(tid)

        for edge in fetched.get("in") or []:
            fid, tid = edge.get("follower_id"), edge.get("following_id")
            if fid and tid:
                followers_map.setdefault(tid, set()).add(fid)
                if len(user_ids) == 1 and tid == user_ids[0]:
                    ordered_followers.append(fid)
    except Exception as err:
        if not _is_schema_missing_err(err, "user_follows"):
            logger.warning(f"[SOCIAL] Failed reading user_follows edges: {err}")

    return ordered_following, ordered_followers, following_map, followers_map


def _batch_user_summaries(
    sb,
    profile_rows: List[Dict[str, Any]],
    viewer_id: Optional[str],
    viewer_following: Optional[Set[str]] = None,
    viewer_followers: Optional[Set[str]] = None,
) -> List[PublicUserSummary]:
    """Enriches profile rows in bulk with progress stats and viewer follow state (zero N+1)."""
    if not profile_rows:
        return []

    target_ids = [str(r["id"]) for r in profile_rows if r.get("id")]
    if not target_ids:
        return []

    def _get_prog():
        for cols in (
            "user_id, streak_days, last_login_date, streak_freezes, last_freeze_date, total_xp, level, problems_solved",
            "user_id, streak_days, last_login_date, total_xp, level, problems_solved",
        ):
            try:
                res = (
                    sb.table("user_progress")
                    .select(cols)
                    .in_("user_id", target_ids)
                    .execute()
                )
                return {str(r["user_id"]): r for r in (res.data or [])}
            except Exception as err:
                if "streak_freezes" in cols and is_missing_schema_column_error(err):
                    continue
                raise
        return {}

    def _get_dsa():
        res = (
            sb.table("dsa_progress")
            .select("user_id, total_solved")
            .in_("user_id", target_ids)
            .execute()
        )
        return {str(r["user_id"]): r for r in (res.data or [])}

    def _get_coding():
        res = (
            sb.table("user_coding_profiles")
            .select("user_id, stats_json")
            .in_("user_id", target_ids)
            .execute()
        )
        return {str(r["user_id"]): r for r in (res.data or [])}

    def _get_topic_prog():
        res = (
            sb.table("user_topic_progress")
            .select("user_id, solved_count")
            .in_("user_id", target_ids)
            .execute()
        )
        counts: Dict[str, int] = {}
        for row in res.data or []:
            uid = str(row.get("user_id") or "")
            if uid:
                counts[uid] = counts.get(uid, 0) + max(0, int(row.get("solved_count") or 0))
        return counts

    def _get_viewer_edges():
        if not viewer_id:
            return set(), set()
        _, _, fg_map, fr_map = _fetch_follow_edges(sb, [viewer_id], limit=1000)
        return fg_map.get(viewer_id, set()), fr_map.get(viewer_id, set())

    batch_tasks: Dict[str, Callable[[], Any]] = {
        "progress": _get_prog,
        "dsa": _get_dsa,
        "coding": _get_coding,
        "topic_prog": _get_topic_prog,
    }
    if viewer_following is None or viewer_followers is None:
        batch_tasks["viewer_edges"] = _get_viewer_edges

    fetched = _run_parallel(batch_tasks)

    prog_map: Dict[str, Dict[str, Any]] = fetched.get("progress") or {}
    dsa_map: Dict[str, Dict[str, Any]] = fetched.get("dsa") or {}
    coding_map: Dict[str, Dict[str, Any]] = fetched.get("coding") or {}
    topic_prog_map: Dict[str, int] = fetched.get("topic_prog") or {}
    if viewer_following is not None and viewer_followers is not None:
        resolved_following, resolved_followers = viewer_following, viewer_followers
    else:
        resolved_following, resolved_followers = fetched.get("viewer_edges") or (set(), set())

    summaries: List[PublicUserSummary] = []
    for row in profile_rows:
        uid = str(row["id"])
        prog = prog_map.get(uid) or {}
        dsa = dsa_map.get(uid) or {}
        lc_total, _, _, _ = _extract_leetcode_counts(coding_map.get(uid), dsa)
        prep_total = int(topic_prog_map.get(uid) or 0)
        can_show_solved = bool(row.get("show_practice_stats", True))
        solved_val = (
            max(int(prog.get("problems_solved") or 0), lc_total + prep_total)
            if can_show_solved
            else 0
        )
        is_fg = uid in resolved_following
        follows_me = uid in resolved_followers

        full_name = (row.get("full_name") or "").strip() or (row.get("username") or "Learner")
        uname = (row.get("username") or "").strip() or None
        summaries.append(
            PublicUserSummary(
                id=uid,
                username=uname,
                handle=derive_display_handle(uname, full_name, uid),
                full_name=full_name,
                headline=(row.get("headline") or "").strip(),
                avatar_url=(row.get("avatar_url") or "").strip(),
                college=(row.get("college") or "").strip(),
                city=(row.get("city") or "").strip(),
                country=(row.get("country") or "").strip(),
                streak_days=resolve_effective_streak(
                    prog.get("streak_days"),
                    prog.get("last_login_date"),
                    prog.get("streak_freezes"),
                    prog.get("last_freeze_date"),
                ),
                total_xp=int(prog.get("total_xp") or 0),
                level=max(1, int(prog.get("level") or (int(prog.get("total_xp") or 0) // 100) or 1)),
                problems_solved=solved_val,
                is_following=is_fg,
                follows_you=follows_me,
                is_mutual=is_fg and follows_me,
            )
        )
    return summaries


def _extract_leetcode_counts(
    coding_row: Optional[Dict[str, Any]],
    dsa_row: Optional[Dict[str, Any]],
) -> Tuple[int, int, int, int]:
    """Resolves exact LeetCode total/easy/medium/hard from synced coding stats with DSA fallback."""
    stats_json = (coding_row or {}).get("stats_json") or {}
    lc = stats_json.get("leetcode") if isinstance(stats_json, dict) and isinstance(stats_json.get("leetcode"), dict) else {}

    lc_easy = max(0, int(lc.get("easy_solved") or 0))
    lc_med = max(0, int(lc.get("medium_solved") or 0))
    lc_hard = max(0, int(lc.get("hard_solved") or 0))
    lc_total = max(0, int(lc.get("total_solved") or 0))
    if lc_total == 0 and (lc_easy + lc_med + lc_hard) > 0:
        lc_total = lc_easy + lc_med + lc_hard

    if lc_total > 0:
        return lc_total, lc_easy, lc_med, lc_hard

    dsa = dsa_row or {}
    dsa_easy = max(0, int(dsa.get("easy_solved") or 0))
    dsa_med = max(0, int(dsa.get("medium_solved") or 0))
    dsa_hard = max(0, int(dsa.get("hard_solved") or 0))
    dsa_total = max(0, int(dsa.get("total_solved") or 0))
    if dsa_total == 0 and (dsa_easy + dsa_med + dsa_hard) > 0:
        dsa_total = dsa_easy + dsa_med + dsa_hard
    return dsa_total, dsa_easy, dsa_med, dsa_hard


def _build_coding_profile_items(coding_row: Optional[Dict[str, Any]]) -> List[PublicCodingProfileItem]:
    """Normalizes coding profile URLs and sanitized platform metrics uniformly."""
    if not coding_row:
        return []
    stats_json = coding_row.get("stats_json") or {}
    if not isinstance(stats_json, dict):
        stats_json = {}

    items: List[PublicCodingProfileItem] = []
    for key, label, col_name in _CODING_PLATFORMS:
        raw_url = _safe_http_url(coding_row.get(col_name))
        plat_stat = stats_json.get(key) if isinstance(stats_json.get(key), dict) else {}
        stat_url = _safe_http_url(plat_stat.get("url"))
        resolved_url = raw_url or stat_url
        handle = str(plat_stat.get("username") or "").strip()
        if not resolved_url and not handle and not plat_stat.get("configured"):
            continue

        metrics: Dict[str, Any] = {
            k: plat_stat[k]
            for k in _SAFE_METRIC_KEYS
            if k in plat_stat and plat_stat[k] is not None
        }
        items.append(
            PublicCodingProfileItem(
                platform=key,
                label=label,
                url=resolved_url,
                handle=handle,
                summary=str(plat_stat.get("summary") or "").strip(),
                verified=bool(plat_stat.get("verified", False)),
                metrics=metrics,
            )
        )
    return items


def _compute_skill_match(
    viewer_skills: List[str],
    viewer_roles: List[str],
    target_skills: List[str],
    target_roles: List[str],
    viewer_avatar: str,
    viewer_name: str,
) -> SkillMatchSummary:
    """Computes normalized Jaccard + role similarity percentage and shared skill tags."""
    target_norm_to_display: Dict[str, str] = {}
    for s in target_skills:
        cleaned = str(s or "").strip()
        if cleaned:
            target_norm_to_display.setdefault(cleaned.lower(), cleaned)

    viewer_norm = {str(s or "").strip().lower() for s in viewer_skills if str(s or "").strip()}
    target_norm = set(target_norm_to_display.keys())

    shared_keys = sorted(viewer_norm & target_norm)
    shared_display = [target_norm_to_display[k] for k in shared_keys[:6]]

    viewer_role_set = {str(r or "").strip().lower() for r in viewer_roles if str(r or "").strip()}
    target_role_set = {str(r or "").strip().lower() for r in target_roles if str(r or "").strip()}
    shared_roles = viewer_role_set & target_role_set

    union_skills = viewer_norm | target_norm
    if union_skills:
        jaccard = len(shared_keys) / len(union_skills)
        # Boost slightly for multiple shared core skills & aligned career goals cleanly bounded to 98%
        role_bonus = 0.12 if shared_roles else 0.0
        raw_pct = round(min(98, max(12 if (shared_keys or shared_roles) else 0, (jaccard * 100) + (len(shared_keys) * 7) + (role_bonus * 100))))
    elif shared_roles:
        raw_pct = 65
    else:
        raw_pct = 0

    if raw_pct >= 75:
        label = "Strong Match"
    elif raw_pct >= 45:
        label = "Good Match"
    elif raw_pct > 0:
        label = "Growing Overlap"
    else:
        label = "Connect to Compare"

    return SkillMatchSummary(
        match_percent=raw_pct,
        match_label=label,
        shared_skills=shared_display,
        viewer_avatar_url=viewer_avatar,
        viewer_initials=_compute_initials(viewer_name),
    )


def _lookup_target_profile(sb, identifier: str) -> Optional[Dict[str, Any]]:
    """Resolves a target profile by normalized username or UUID using explicit allowlist."""
    cleaned = str(identifier or "").strip()
    if not cleaned:
        return None

    if is_valid_uuid(cleaned):
        rows = _fetch_profile_rows_by_filter(
            sb,
            lambda cols: sb.table("profiles").select(cols).eq("id", cleaned).limit(1),
        )
        return rows[0] if rows else None

    clean_uname = normalize_username(cleaned)
    ok, _ = validate_username(clean_uname)
    if not ok:
        return None

    escaped = _escape_ilike(clean_uname)
    rows = _fetch_profile_rows_by_filter(
        sb,
        lambda cols: sb.table("profiles").select(cols).ilike("username", escaped).limit(5),
    )
    for row in rows:
        if normalize_username(row.get("username")) == clean_uname:
            return row
    return None


def _notify_profile_view(
    sb,
    target_id: str,
    viewer_id: Optional[str],
    viewer_row: Optional[Dict[str, Any]] = None,
) -> None:
    """Best-effort daily-deduplicated notification letting the owner know who viewed their profile."""
    if not viewer_id or viewer_id == target_id:
        return

    try:
        v_row = dict(viewer_row) if viewer_row else {}
        if not v_row or ("username" not in v_row and "full_name" not in v_row):
            rows = (
                sb.table("profiles")
                .select("id, username, full_name, avatar_url")
                .eq("id", viewer_id)
                .limit(1)
                .execute()
                .data
                or []
            )
            v_row = dict(rows[0]) if rows else {}

        viewer_username = (v_row.get("username") or "").strip() or None
        viewer_name = (v_row.get("full_name") or "").strip() or (viewer_username or "A peer")
        viewer_handle = derive_display_handle(viewer_username, viewer_name, viewer_id)
        actor_text = (
            f"{viewer_name} (@{viewer_handle})"
            if viewer_name.lower() != viewer_handle.lower()
            else f"@{viewer_handle}"
        )
        today_utc = datetime.now(timezone.utc).date().isoformat()
        send_notification(
            user_id=target_id,
            notification_type=NotificationType.PROFILE_VIEW.value,
            title="Profile View",
            body=f"{actor_text} viewed your profile.",
            url=f"/u/{viewer_username or viewer_id}",
            metadata={
                "kind": "profile_view",
                "viewer_id": viewer_id,
                "viewer_name": viewer_name,
                "viewer_handle": viewer_handle,
                "viewer_avatar_url": (v_row.get("avatar_url") or "").strip(),
                "view_date": today_utc,
            },
            check_preferences=False,
        )
    except Exception as notify_err:
        logger.debug(f"[SOCIAL] Profile view notification skipped safely: {notify_err}")


def _dispatch_profile_view_notification(
    sb,
    target_id: str,
    viewer_id: Optional[str],
    viewer_row: Optional[Dict[str, Any]] = None,
) -> None:
    """Fires profile-view alerts asynchronously on live requests so profile latency stays zero-impact."""
    if not viewer_id or viewer_id == target_id:
        return
    if _is_real_supabase(sb):
        copied = dict(viewer_row) if viewer_row else None
        _SOCIAL_EXECUTOR.submit(_notify_profile_view, sb, target_id, viewer_id, copied)
    else:
        _notify_profile_view(sb, target_id, viewer_id, viewer_row=viewer_row)


def _get_prep_taxonomy_maps(sb) -> Dict[str, Any]:
    """Caches static category/topic lookup tables in Redis (15m TTL) to eliminate repeated 1s scans."""
    use_cache = _is_real_supabase(sb)
    cache_key = "social:prep_taxonomy:v1"
    if use_cache:
        cached = get_json(cache_key)
        if isinstance(cached, dict) and "topic_bucket_by_id" in cached:
            return cached

    def _compute() -> Dict[str, Any]:
        tax_data = _run_parallel(
            {
                "topics": lambda: sb.table("topics").select("id, category_id, slug, name").limit(200).execute().data,
                "categories": lambda: sb.table("categories").select("id, slug, name").limit(50).execute().data,
                "apt_topics": lambda: sb.table("aptitude_topics").select("id, category_id, slug, topic_name").limit(200).execute().data,
                "apt_categories": lambda: sb.table("aptitude_categories").select("id, slug, category_name").limit(50).execute().data,
            },
            timeout=5.0,
        )
        cat_bucket_by_id: Dict[str, str] = {}
        for c in tax_data.get("categories") or []:
            cid = str(c.get("id") or "")
            bucket = resolve_prep_category_bucket(c.get("slug") or c.get("name"))
            if cid and bucket:
                cat_bucket_by_id[cid] = bucket

        topic_bucket_by_id: Dict[str, str] = {}
        for t in tax_data.get("topics") or []:
            tid = str(t.get("id") or "")
            bucket = cat_bucket_by_id.get(str(t.get("category_id") or ""))
            if tid and bucket:
                topic_bucket_by_id[tid] = bucket

        apt_cat_bucket: Dict[str, str] = {}
        for ac in tax_data.get("apt_categories") or []:
            aid = ac.get("id")
            bucket = resolve_prep_category_bucket(ac.get("slug") or ac.get("category_name"))
            if aid is not None and bucket:
                apt_cat_bucket[str(aid)] = bucket

        apt_topic_bucket: Dict[str, str] = {}
        for at in tax_data.get("apt_topics") or []:
            atid = at.get("id")
            acid = at.get("category_id")
            if atid is not None and acid is not None and str(acid) in apt_cat_bucket:
                apt_topic_bucket[str(atid)] = apt_cat_bucket[str(acid)]

        payload = {
            "topic_bucket_by_id": topic_bucket_by_id,
            "apt_topic_bucket": apt_topic_bucket,
        }
        if use_cache:
            set_json(cache_key, payload, ttl_seconds=_PREP_TAXONOMY_CACHE_TTL)
        return payload

    return run_singleflight(cache_key, _compute) if use_cache else _compute()


def get_public_profile(identifier: str, viewer_id: Optional[str] = None) -> PublicProfileDetail:
    """Fetches a privacy-aware, allowlisted public/friend profile by username or user ID."""
    sb = _require_supabase()
    clean_ident = str(identifier or "").strip()

    if is_valid_uuid(clean_ident):
        edge_ids = [clean_ident] + ([viewer_id] if viewer_id and viewer_id != clean_ident else [])
        stage1 = _run_parallel(
            {
                "target": lambda: _lookup_target_profile(sb, clean_ident),
                "edges": lambda: _fetch_follow_edges(sb, edge_ids, limit=1000),
            }
        )
        target = stage1.get("target")
        if not target:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found.",
            )
        target_id = str(target["id"])
        is_own_profile = bool(viewer_id and viewer_id == target_id)
        _, _, fg_map, fr_map = stage1.get("edges") or ([], [], {}, {})
    else:
        target = _lookup_target_profile(sb, clean_ident)
        if not target:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found.",
            )
        target_id = str(target["id"])
        is_own_profile = bool(viewer_id and viewer_id == target_id)
        edge_ids = [target_id] + ([viewer_id] if viewer_id and viewer_id != target_id else [])
        _, _, fg_map, fr_map = _fetch_follow_edges(sb, edge_ids, limit=1000)

    privacy = _extract_privacy(target)

    target_following = fg_map.get(target_id, set())
    target_followers = fr_map.get(target_id, set())
    viewer_following = fg_map.get(viewer_id, set()) if viewer_id else set()

    is_following = target_id in viewer_following
    follows_you = bool(viewer_id and viewer_id in target_following)
    is_mutual = is_following and follows_you
    mutual_count = len(viewer_following & (target_followers | target_following) - {target_id, viewer_id or ""}) if viewer_id else 0

    relationship = SocialRelationship(
        followers_count=len(target_followers),
        following_count=len(target_following),
        mutual_count=max(0, mutual_count),
        is_following=is_following,
        follows_you=follows_you,
        is_mutual=is_mutual,
    )

    target_uname = (target.get("username") or "").strip() or None
    target_full_name = (target.get("full_name") or "").strip() or (target_uname or "Learner")
    identity = PublicProfileIdentity(
        id=target_id,
        username=target_uname,
        handle=derive_display_handle(target_uname, target_full_name, target_id),
        full_name=target_full_name,
        headline=(target.get("headline") or "").strip(),
        avatar_url=(target.get("avatar_url") or "").strip(),
        college=(target.get("college") or "").strip(),
        city=(target.get("city") or "").strip(),
        state=(target.get("state") or "").strip(),
        country=(target.get("country") or "").strip(),
        about=(target.get("about") or "").strip(),
    )

    is_locked = (not privacy.is_public) and (not is_mutual) and (not is_own_profile)
    if is_locked:
        if viewer_id and not is_own_profile:
            _dispatch_profile_view_notification(sb, target_id, viewer_id)
        identity.about = ""
        return PublicProfileDetail(
            profile=identity,
            privacy=privacy,
            is_own_profile=False,
            is_locked=True,
            relationship=relationship,
        )

    can_view_playlists = is_own_profile or privacy.show_saved_playlists
    can_view_coding = is_own_profile or privacy.show_coding_stats
    can_view_practice = is_own_profile or privacy.show_practice_stats

    today_utc = datetime.now(timezone.utc).date().isoformat()
    cutoff_iso = (datetime.now(timezone.utc) - timedelta(days=90)).isoformat()

    tasks: Dict[str, Callable[[], Any]] = {
        "progress": lambda: _fetch_single_progress_safe(sb, target_id),
        "skills": lambda: (
            sb.table("user_skills")
            .select("skill_name")
            .eq("user_id", target_id)
            .limit(40)
            .execute()
            .data
        ),
        "career": lambda: (
            sb.table("career_preferences")
            .select("target_roles")
            .eq("user_id", target_id)
            .limit(1)
            .execute()
            .data
        ),
        "certs": lambda: (
            sb.table("certifications").select("id").eq("user_id", target_id).limit(50).execute().data
        ),
        "achievements": lambda: (
            sb.table("achievements").select("id").eq("user_id", target_id).limit(50).execute().data
        ),
        "projects": lambda: (
            sb.table("projects")
            .select("id, project_name, description, technologies, github_url, live_demo_url")
            .eq("user_id", target_id)
            .order("created_at", desc=True)
            .limit(6)
            .execute()
            .data
        ),
    }

    if can_view_coding or can_view_practice:
        tasks["coding"] = lambda: (
            sb.table("user_coding_profiles")
            .select("leetcode_url, github_url, hackerrank_url, codechef_url, geeksforgeeks_url, codeforces_url, stats_json")
            .eq("user_id", target_id)
            .limit(1)
            .execute()
            .data
        )
    if can_view_practice:
        tasks["dsa"] = lambda: (
            sb.table("dsa_progress")
            .select("total_solved, easy_solved, medium_solved, hard_solved")
            .eq("user_id", target_id)
            .limit(1)
            .execute()
            .data
        )
        tasks["topic_progress"] = lambda: (
            sb.table("user_topic_progress")
            .select("topic_id, attempted_count, solved_count, total_time_seconds, last_practiced_at")
            .eq("user_id", target_id)
            .limit(200)
            .execute()
            .data
        )
        tasks["taxonomy"] = lambda: _get_prep_taxonomy_maps(sb)
        tasks["question_attempts"] = lambda: (
            sb.table("question_attempts")
            .select("question_id, is_correct, time_taken_seconds, attempted_at")
            .eq("user_id", target_id)
            .gte("attempted_at", cutoff_iso)
            .limit(1000)
            .execute()
            .data
        )
        tasks["aptitude_attempts"] = lambda: (
            sb.table("user_aptitude_attempts")
            .select("topic_id, question_id, is_correct, time_taken_seconds, attempted_at")
            .eq("user_id", target_id)
            .limit(1000)
            .execute()
            .data
        )
    if can_view_playlists:
        tasks["playlists"] = lambda: (
            sb.table("saved_playlists")
            .select("playlist_id, title, channel, description, level, video_count, duration, playlist_url, thumbnail, source, skill_query, created_at")
            .eq("user_id", target_id)
            .order("created_at", desc=True)
            .limit(24)
            .execute()
            .data
        )
        tasks["video_progress"] = lambda: (
            sb.table("video_progress")
            .select("playlist_id, watched")
            .eq("user_id", target_id)
            .eq("watched", True)
            .limit(2000)
            .execute()
            .data
        )

    if viewer_id and not is_own_profile:
        tasks["viewer_profile"] = lambda: (
            sb.table("profiles")
            .select("id, username, full_name, avatar_url")
            .eq("id", viewer_id)
            .limit(1)
            .execute()
            .data
        )
        tasks["viewer_skills"] = lambda: (
            sb.table("user_skills").select("skill_name").eq("user_id", viewer_id).limit(40).execute().data
        )
        tasks["viewer_roles"] = lambda: (
            sb.table("career_preferences").select("target_roles").eq("user_id", viewer_id).limit(1).execute().data
        )
        tasks["nudged_today"] = lambda: (
            sb.table("user_nudges")
            .select("id")
            .eq("sender_id", viewer_id)
            .eq("recipient_id", target_id)
            .eq("nudge_date", today_utc)
            .limit(1)
            .execute()
            .data
        )

    data = _run_parallel(tasks, timeout=6.0)

    prog_row = ((data.get("progress") or [{}]) or [{}])[0] or {}
    dsa_row = ((data.get("dsa") or [{}]) or [{}])[0] or {}
    coding_row = ((data.get("coding") or [None]) or [None])[0]

    leetcode_total, easy_solved, medium_solved, hard_solved = _extract_leetcode_counts(
        coding_row if can_view_coding else None,
        dsa_row,
    )

    tax_maps = data.get("taxonomy") or {}
    topic_bucket_by_id: Dict[str, str] = {
        str(k): str(v) for k, v in (tax_maps.get("topic_bucket_by_id") or {}).items()
    }

    utp_buckets: Dict[str, int] = {"aptitude": 0, "reasoning": 0, "verbal": 0}
    for utp in data.get("topic_progress") or []:
        bucket = topic_bucket_by_id.get(str(utp.get("topic_id") or ""), "aptitude")
        utp_buckets[bucket] += max(0, int(utp.get("solved_count") or 0))

    apt_topic_bucket: Dict[str, str] = {
        str(k): str(v) for k, v in (tax_maps.get("apt_topic_bucket") or {}).items()
    }

    legacy_qids: Dict[str, Set[Any]] = {"aptitude": set(), "reasoning": set(), "verbal": set()}
    for att in data.get("aptitude_attempts") or []:
        if att.get("is_correct") is not True:
            continue
        qid = att.get("question_id")
        if qid is None:
            continue
        tid = att.get("topic_id")
        bucket = apt_topic_bucket.get(str(tid)) if tid is not None else "aptitude"
        legacy_qids[bucket or "aptitude"].add(qid)

    focus_days: List[PublicFocusDayItem] = []
    if can_view_practice:
        qa_rows = data.get("question_attempts") or []
        qids = list({str(r.get("question_id")) for r in qa_rows if r.get("question_id")})[:500]
        question_topic_map: Dict[str, str] = {}
        if qids:
            try:
                q_rows = sb.table("questions").select("id, topic_id").in_("id", qids).execute().data or []
                for qr in q_rows:
                    if qr.get("id") and qr.get("topic_id"):
                        question_topic_map[str(qr["id"])] = str(qr["topic_id"])
            except Exception as err:
                logger.warning(f"Failed mapping question topics for focus city: {err}")

        raw_focus = aggregate_prep_focus_days(
            question_attempts=qa_rows,
            question_topic_map=question_topic_map,
            topic_bucket_by_id=topic_bucket_by_id,
            aptitude_attempts=data.get("aptitude_attempts") or [],
            apt_topic_bucket=apt_topic_bucket,
            topic_progress=data.get("topic_progress") or [],
            days_back=90,
        )
        focus_days = [PublicFocusDayItem(**d) for d in raw_focus]

    aptitude_solved = max(utp_buckets["aptitude"], len(legacy_qids["aptitude"]))
    reasoning_solved = max(utp_buckets["reasoning"], len(legacy_qids["reasoning"]))
    verbal_solved = max(utp_buckets["verbal"], len(legacy_qids["verbal"]))

    placement_total = aptitude_solved + reasoning_solved + verbal_solved
    base_solved = int(prog_row.get("problems_solved") or 0)
    combined_solved = max(base_solved, leetcode_total + placement_total)

    solved_breakdown: Optional[SolvedBreakdown] = None
    if can_view_practice:
        solved_breakdown = SolvedBreakdown(
            total_solved=combined_solved,
            leetcode_total=leetcode_total,
            dsa_total=leetcode_total,
            easy_solved=easy_solved,
            medium_solved=medium_solved,
            hard_solved=hard_solved,
            aptitude_solved=aptitude_solved,
            reasoning_solved=reasoning_solved,
            verbal_solved=verbal_solved,
        )

    stats = PublicStatsSummary(
        streak_days=resolve_effective_streak(
            prog_row.get("streak_days"),
            prog_row.get("last_login_date"),
            prog_row.get("streak_freezes"),
            prog_row.get("last_freeze_date"),
        ),
        total_xp=int(prog_row.get("total_xp") or 0),
        level=max(1, int(prog_row.get("level") or 1)),
        badges_count=len(data.get("certs") or []) + len(data.get("achievements") or []),
        problems_solved=combined_solved if can_view_practice else 0,
    )

    coding_profiles = _build_coding_profile_items(coding_row) if can_view_coding else []

    watched_counts: Dict[str, int] = {}
    for vp in data.get("video_progress") or []:
        pid = str(vp.get("playlist_id") or "")
        if pid:
            watched_counts[pid] = watched_counts.get(pid, 0) + 1

    saved_playlists: List[PublicSavedPlaylistItem] = []
    playlist_topics: List[str] = []
    if can_view_playlists:
        for pl in data.get("playlists") or []:
            pid = str(pl.get("playlist_id") or "")
            if not pid:
                continue
            skill_q = str(pl.get("skill_query") or "").strip()
            if skill_q:
                playlist_topics.append(skill_q)
            saved_playlists.append(
                PublicSavedPlaylistItem(
                    playlist_id=pid,
                    title=str(pl.get("title") or "Untitled Playlist").strip(),
                    channel=str(pl.get("channel") or "").strip(),
                    description=str(pl.get("description") or "").strip(),
                    level=str(pl.get("level") or "all").strip(),
                    video_count=str(pl.get("video_count") or "?"),
                    duration=str(pl.get("duration") or "?"),
                    playlist_url=_safe_http_url(pl.get("playlist_url")),
                    thumbnail=_safe_http_url(pl.get("thumbnail")),
                    source=str(pl.get("source") or "youtube"),
                    skill_query=skill_q,
                    watched_videos=watched_counts.get(pid, 0),
                )
            )

    target_skills = [str(r.get("skill_name") or "").strip() for r in (data.get("skills") or []) if r.get("skill_name")]
    target_roles = ((data.get("career") or [{}]) or [{}])[0].get("target_roles") or []

    currently_learning_seen: Set[str] = set()
    currently_learning: List[str] = []
    for item in [*target_skills, *playlist_topics]:
        key = item.lower()
        if item and key not in currently_learning_seen:
            currently_learning_seen.add(key)
            currently_learning.append(item)
        if len(currently_learning) >= 10:
            break

    projects: List[PublicProjectItem] = []
    for prj in data.get("projects") or []:
        projects.append(
            PublicProjectItem(
                id=str(prj.get("id") or ""),
                project_name=str(prj.get("project_name") or "").strip(),
                description=str(prj.get("description") or "").strip(),
                technologies=[str(t) for t in (prj.get("technologies") or []) if t],
                github_url=_safe_http_url(prj.get("github_url")),
                live_demo_url=_safe_http_url(prj.get("live_demo_url")),
            )
        )

    if is_own_profile:
        vibe_match = SkillMatchSummary(
            match_percent=100,
            match_label="Your Profile",
            shared_skills=target_skills[:6],
            viewer_avatar_url=identity.avatar_url,
            viewer_initials=_compute_initials(identity.full_name),
        )
    elif viewer_id:
        v_prof = ((data.get("viewer_profile") or [{}]) or [{}])[0] or {}
        _dispatch_profile_view_notification(sb, target_id, viewer_id, viewer_row=v_prof)
        v_skills = [str(r.get("skill_name") or "").strip() for r in (data.get("viewer_skills") or []) if r.get("skill_name")]
        v_roles = ((data.get("viewer_roles") or [{}]) or [{}])[0].get("target_roles") or []
        vibe_match = _compute_skill_match(
            viewer_skills=v_skills,
            viewer_roles=v_roles,
            target_skills=target_skills,
            target_roles=target_roles,
            viewer_avatar=(v_prof.get("avatar_url") or "").strip(),
            viewer_name=(v_prof.get("full_name") or "").strip(),
        )
    else:
        vibe_match = SkillMatchSummary(
            match_percent=0,
            match_label="Sign in to compare",
            shared_skills=target_skills[:4],
        )

    return PublicProfileDetail(
        profile=identity,
        privacy=privacy,
        is_own_profile=is_own_profile,
        is_locked=False,
        relationship=relationship,
        stats=stats,
        vibe_match=vibe_match,
        solved_breakdown=solved_breakdown,
        coding_profiles=coding_profiles,
        saved_playlists=saved_playlists,
        currently_learning=currently_learning,
        projects=projects,
        focus_days=focus_days,
        nudged_today=bool(data.get("nudged_today")),
    )


def follow_user(viewer_id: str, target_user_id: str) -> FollowActionResponse:
    """Creates a follow edge from viewer_id -> target_user_id and notifies target."""
    if not is_valid_uuid(target_user_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID format.")
    if viewer_id == target_user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot follow yourself.")

    sb = _require_supabase()
    target_rows = _fetch_profile_rows_by_filter(
        sb,
        lambda cols: sb.table("profiles").select("id, username, full_name").eq("id", target_user_id).limit(1),
    )
    if not target_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User profile not found.")

    try:
        sb.table("user_follows").upsert(
            {"follower_id": viewer_id, "following_id": target_user_id},
            on_conflict="follower_id,following_id",
        ).execute()
    except Exception as err:
        if _is_schema_missing_err(err, "user_follows"):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Social database tables are not initialized. Please run migration 20261215_add_social_friends_and_privacy.sql.",
            )
        logger.error(f"[SOCIAL] Failed creating follow edge {viewer_id} -> {target_user_id}: {err}")
        raise HTTPException(status_code=500, detail="Failed to follow user.")

    _, _, fg_map, fr_map = _fetch_follow_edges(sb, [target_user_id], limit=1000)
    follows_you = viewer_id in fg_map.get(target_user_id, set())
    followers_count = len(fr_map.get(target_user_id, set()))
    if _is_real_supabase(sb):
        _invalidate_social_caches(viewer_id, target_user_id)

    # Best-effort follow notification without risking follow request reliability
    try:
        viewer_res = sb.table("profiles").select("full_name, username, avatar_url").eq("id", viewer_id).limit(1).execute()
        v_row = (viewer_res.data or [{}])[0] or {}
        actor_name = (v_row.get("full_name") or "").strip() or (v_row.get("username") or "A peer")
        actor_handle = derive_display_handle(v_row.get("username"), actor_name, viewer_id)
        actor_label = f"@{actor_handle}" if actor_name == actor_handle else f"{actor_name} (@{actor_handle})"
        dest_url = f"/u/{v_row['username']}" if v_row.get("username") else f"/u/{viewer_id}"
        send_notification(
            user_id=target_user_id,
            notification_type="general",
            title="New Follower",
            body=f"{actor_label} started following your learning journey.",
            url=dest_url,
            metadata={
                "kind": "follow",
                "follower_id": viewer_id,
                "actor_name": actor_name,
                "actor_avatar_url": (v_row.get("avatar_url") or "").strip(),
            },
            check_preferences=False,
        )
    except Exception as notify_err:
        logger.debug(f"[SOCIAL] Follow notification skipped safely: {notify_err}")

    return FollowActionResponse(
        success=True,
        target_user_id=target_user_id,
        is_following=True,
        follows_you=follows_you,
        is_mutual=follows_you,
        followers_count=followers_count,
    )


def unfollow_user(viewer_id: str, target_user_id: str) -> FollowActionResponse:
    """Removes a follow edge cleanly and returns updated relationship state."""
    if not is_valid_uuid(target_user_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID format.")
    if viewer_id == target_user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot unfollow yourself.")

    sb = _require_supabase()
    try:
        (
            sb.table("user_follows")
            .delete()
            .eq("follower_id", viewer_id)
            .eq("following_id", target_user_id)
            .execute()
        )
    except Exception as err:
        if _is_schema_missing_err(err, "user_follows"):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Social database tables are not initialized. Please run migration 20261215_add_social_friends_and_privacy.sql.",
            )
        logger.error(f"[SOCIAL] Failed deleting follow edge {viewer_id} -> {target_user_id}: {err}")
        raise HTTPException(status_code=500, detail="Failed to unfollow user.")

    _, _, fg_map, fr_map = _fetch_follow_edges(sb, [target_user_id], limit=1000)
    follows_you = viewer_id in fg_map.get(target_user_id, set())
    followers_count = len(fr_map.get(target_user_id, set()))
    if _is_real_supabase(sb):
        _invalidate_social_caches(viewer_id, target_user_id)

    return FollowActionResponse(
        success=True,
        target_user_id=target_user_id,
        is_following=False,
        follows_you=follows_you,
        is_mutual=False,
        followers_count=followers_count,
    )


def get_friends_hub(viewer_id: str) -> FriendsListResponse:
    """Returns Mutual Friends, Following, Followers, and streak leaderboard in 2 parallel rounds + Redis cache."""
    sb = _require_supabase()
    use_cache = _is_real_supabase(sb)
    cache_key = f"social:hub:v1:{viewer_id}"

    if use_cache:
        cached = get_json(cache_key)
        if isinstance(cached, dict):
            log_cache_event("social_hub", "hit")
            return FriendsListResponse.model_validate(cached)
        log_cache_event("social_hub", "miss")

    def _compute() -> FriendsListResponse:
        # Round 1: fetch viewer profile, viewer edges, and recent public leaderboard pool concurrently.
        stage1 = _run_parallel(
            {
                "viewer_rows": lambda: _fetch_profile_rows_by_filter(
                    sb,
                    lambda cols: sb.table("profiles").select(cols).eq("id", viewer_id).limit(1),
                ),
                "viewer_edges": lambda: _fetch_follow_edges(sb, [viewer_id], limit=1000),
                "public_rows": lambda: _fetch_profile_rows_by_filter(
                    sb,
                    lambda cols: (
                        sb.table("profiles").select(cols).eq("is_public", True).order("updated_at", desc=True).limit(160)
                        if "is_public" in cols
                        else sb.table("profiles").select(cols).order("updated_at", desc=True).limit(160)
                    ),
                ),
            },
            timeout=6.0,
        )

        viewer_rows = stage1.get("viewer_rows") or []
        viewer_row = viewer_rows[0] if viewer_rows else {}
        ordered_following, ordered_followers, fg_map, fr_map = stage1.get("viewer_edges") or ([], [], {}, {})
        fg_set = fg_map.get(viewer_id, set())
        fr_set = fr_map.get(viewer_id, set())

        public_rows = stage1.get("public_rows") or []
        row_by_id: Dict[str, Dict[str, Any]] = {}
        if viewer_row and viewer_row.get("id"):
            row_by_id[str(viewer_row["id"])] = viewer_row
        for pr in public_rows:
            pid = str(pr.get("id") or "")
            if pid and pid not in row_by_id:
                row_by_id[pid] = pr

        all_peer_ids = list(dict.fromkeys([*ordered_following, *ordered_followers]))[:120]
        missing_peer_ids = [pid for pid in all_peer_ids if pid not in row_by_id]
        if missing_peer_ids:
            extra_peers = _fetch_profile_rows_by_filter(
                sb,
                lambda cols: sb.table("profiles").select(cols).in_("id", missing_peer_ids),
            )
            for pr in extra_peers:
                pid = str(pr.get("id") or "")
                if pid:
                    row_by_id[pid] = pr

        # Round 2: Single combined _batch_user_summaries call reusing prefetched viewer edges (zero redundant calls).
        extra_public_rows = [
            r
            for r in public_rows
            if r.get("id") and str(r["id"]) != viewer_id and bool(r.get("is_public", True))
        ][:160]

        combined_ids: List[str] = []
        seen_combined: Set[str] = set()
        for uid in [viewer_id, *all_peer_ids, *(str(r["id"]) for r in extra_public_rows)]:
            if uid in row_by_id and uid not in seen_combined:
                seen_combined.add(uid)
                combined_ids.append(uid)

        combined_rows = [row_by_id[uid] for uid in combined_ids]
        summary_by_id: Dict[str, PublicUserSummary] = {
            item.id: item
            for item in _batch_user_summaries(
                sb,
                combined_rows,
                viewer_id,
                viewer_following=fg_set,
                viewer_followers=fr_set,
            )
        }

        following_list = [summary_by_id[uid] for uid in ordered_following if uid in summary_by_id]
        followers_list = [summary_by_id[uid] for uid in ordered_followers if uid in summary_by_id]
        mutual_list = [item for item in following_list if item.id in fr_set]

        leaderboard_candidates: List[PublicUserSummary] = []
        seen_lb: Set[str] = set()
        for uid in [*ordered_following, viewer_id, *(str(r["id"]) for r in extra_public_rows)]:
            if uid in summary_by_id and uid not in seen_lb:
                seen_lb.add(uid)
                leaderboard_candidates.append(summary_by_id[uid])

        leaderboard = sorted(
            leaderboard_candidates,
            key=lambda u: (u.streak_days, u.problems_solved, u.total_xp),
            reverse=True,
        )[:160]

        resp = FriendsListResponse(
            viewer_username=viewer_row.get("username") or None,
            viewer_college=(viewer_row.get("college") or "").strip(),
            followers_count=len(fr_set),
            following_count=len(fg_set),
            mutual_count=len(fg_set & fr_set),
            mutual_friends=mutual_list,
            following=following_list,
            followers=followers_list,
            leaderboard=leaderboard,
        )
        if use_cache:
            set_json(cache_key, resp.model_dump(), ttl_seconds=_SOCIAL_HUB_CACHE_TTL)
        return resp

    return run_singleflight(cache_key, _compute) if use_cache else _compute()


def discover_peers(
    viewer_id: Optional[str],
    query: str = "",
    scope: str = "all",
    limit: int = 24,
) -> DiscoverPeersResponse:
    """Searches discoverable public profiles by username, name, or college safely."""
    sb = _require_supabase()
    clean_q = str(query or "").strip()[:60]
    safe_limit = max(1, min(30, int(limit)))
    normalized_scope = "college" if scope == "college" else "all"
    use_cache = _is_real_supabase(sb) and not clean_q
    cache_key = f"social:discover:v1:{viewer_id or 'anon'}:{normalized_scope}:{safe_limit}"

    if use_cache:
        cached = get_json(cache_key)
        if isinstance(cached, dict):
            log_cache_event("social_discover", "hit")
            return DiscoverPeersResponse.model_validate(cached)
        log_cache_event("social_discover", "miss")

    def _compute() -> DiscoverPeersResponse:
        viewer_college = ""

        def _build_discover_query(cols: str):
            q = sb.table("profiles").select(cols)
            if "is_public" in cols:
                q = q.eq("is_public", True)
            if viewer_id:
                q = q.neq("id", viewer_id)
            if normalized_scope == "college" and viewer_college:
                q = q.ilike("college", f"%{_escape_ilike(viewer_college)}%")
            if clean_q:
                esc = _escape_ilike(clean_q)
                q = q.or_(
                    f"username.ilike.%{esc}%,full_name.ilike.%{esc}%,college.ilike.%{esc}%,headline.ilike.%{esc}%"
                )
            return q.order("updated_at", desc=True).limit(safe_limit)

        stage1_tasks: Dict[str, Callable[[], Any]] = {}
        if viewer_id:
            stage1_tasks["viewer_edges"] = lambda: _fetch_follow_edges(sb, [viewer_id], limit=1000)
        if normalized_scope == "college" and viewer_id:
            stage1_tasks["viewer_profile"] = lambda: _fetch_profile_rows_by_filter(
                sb,
                lambda cols: sb.table("profiles").select("college").eq("id", viewer_id).limit(1),
            )
        else:
            stage1_tasks["rows"] = lambda: _fetch_profile_rows_by_filter(sb, _build_discover_query)

        stage1 = _run_parallel(stage1_tasks) if stage1_tasks else {}
        if normalized_scope == "college" and viewer_id:
            v_rows = stage1.get("viewer_profile") or []
            if v_rows:
                viewer_college = (v_rows[0].get("college") or "").strip()
            rows = _fetch_profile_rows_by_filter(sb, _build_discover_query)
        else:
            rows = stage1.get("rows") or []

        fg_set: Optional[Set[str]] = None
        fr_set: Optional[Set[str]] = None
        edges = stage1.get("viewer_edges")
        if viewer_id and isinstance(edges, tuple) and len(edges) >= 4:
            fg_set = edges[2].get(viewer_id, set())
            fr_set = edges[3].get(viewer_id, set())

        peers = _batch_user_summaries(
            sb,
            rows,
            viewer_id,
            viewer_following=fg_set,
            viewer_followers=fr_set,
        )
        peers.sort(key=lambda p: (bool(p.username), p.streak_days, p.total_xp), reverse=True)

        resp = DiscoverPeersResponse(
            query=clean_q,
            scope=normalized_scope,
            total=len(peers),
            peers=peers,
        )
        if use_cache:
            set_json(cache_key, resp.model_dump(), ttl_seconds=_SOCIAL_HUB_CACHE_TTL)
        return resp

    return run_singleflight(cache_key, _compute) if use_cache else _compute()


def get_recommended_peers(viewer_id: Optional[str], limit: int = 8) -> RecommendedPeersResponse:
    """Recommends non-followed public learners ranked by shared skills, target roles, and campus."""
    sb = _require_supabase()
    safe_limit = max(1, min(16, int(limit)))
    use_cache = _is_real_supabase(sb)
    cache_key = f"social:recs:v1:{viewer_id or 'anon'}:{safe_limit}"

    if use_cache:
        cached = get_json(cache_key)
        if isinstance(cached, dict):
            log_cache_event("social_recs", "hit")
            return RecommendedPeersResponse.model_validate(cached)
        log_cache_event("social_recs", "miss")

    def _compute() -> RecommendedPeersResponse:
        def _public_profiles_query():
            return _fetch_profile_rows_by_filter(
                sb,
                lambda cols: (
                    sb.table("profiles").select(cols).eq("is_public", True).order("updated_at", desc=True).limit(60)
                    if "is_public" in cols
                    else sb.table("profiles").select(cols).order("updated_at", desc=True).limit(60)
                ),
            )

        base_tasks: Dict[str, Callable[[], Any]] = {
            "public_profiles": _public_profiles_query,
        }
        if viewer_id:
            base_tasks["viewer_profile"] = lambda: (
                _fetch_profile_rows_by_filter(
                    sb,
                    lambda cols: sb.table("profiles").select("college").eq("id", viewer_id).limit(1),
                )
            )
            base_tasks["viewer_skills"] = lambda: (
                sb.table("user_skills").select("skill_name").eq("user_id", viewer_id).limit(40).execute().data
            )
            base_tasks["viewer_roles"] = lambda: (
                sb.table("career_preferences").select("target_roles").eq("user_id", viewer_id).limit(1).execute().data
            )
            base_tasks["viewer_playlists"] = lambda: (
                sb.table("saved_playlists").select("skill_query").eq("user_id", viewer_id).limit(20).execute().data
            )
            base_tasks["viewer_edges"] = lambda: _fetch_follow_edges(sb, [viewer_id], limit=1000)

        base = _run_parallel(base_tasks)
        viewer_college = ""
        viewer_skills: List[str] = []
        viewer_roles: List[str] = []
        following_set: Set[str] = set()
        followers_set: Set[str] = set()

        if viewer_id:
            vp = (base.get("viewer_profile") or [{}])[0] or {}
            viewer_college = (vp.get("college") or "").strip().lower()
            viewer_skills.extend(
                str(r.get("skill_name") or "").strip()
                for r in (base.get("viewer_skills") or [])
                if r.get("skill_name")
            )
            viewer_skills.extend(
                str(r.get("skill_query") or "").strip()
                for r in (base.get("viewer_playlists") or [])
                if r.get("skill_query")
            )
            vr_row = (base.get("viewer_roles") or [{}])[0] or {}
            viewer_roles = [str(r or "").strip() for r in (vr_row.get("target_roles") or []) if r]
            edges = base.get("viewer_edges")
            if isinstance(edges, tuple) and len(edges) >= 4:
                following_set = edges[2].get(viewer_id, set())
                followers_set = edges[3].get(viewer_id, set())

        all_public = [
            r
            for r in (base.get("public_profiles") or [])
            if r.get("id") and str(r["id"]) != (viewer_id or "") and bool(r.get("is_public", True))
        ]
        unfollowed = [r for r in all_public if str(r["id"]) not in following_set]
        candidate_rows = (unfollowed if unfollowed else all_public)[:36]
        candidate_ids = [str(r["id"]) for r in candidate_rows]
        if not candidate_ids:
            empty_resp = RecommendedPeersResponse(viewer_skills_count=len(viewer_skills), peers=[])
            if use_cache:
                set_json(cache_key, empty_resp.model_dump(), ttl_seconds=_SOCIAL_RECS_CACHE_TTL)
            return empty_resp

        detail_tasks: Dict[str, Callable[[], Any]] = {
            "summaries": lambda: _batch_user_summaries(
                sb,
                candidate_rows,
                viewer_id,
                viewer_following=following_set if viewer_id else None,
                viewer_followers=followers_set if viewer_id else None,
            ),
            "skills": lambda: sb.table("user_skills").select("user_id, skill_name").in_("user_id", candidate_ids).limit(600).execute().data,
            "roles": lambda: sb.table("career_preferences").select("user_id, target_roles").in_("user_id", candidate_ids).limit(200).execute().data,
            "playlists": lambda: sb.table("saved_playlists").select("user_id, skill_query").in_("user_id", candidate_ids).limit(300).execute().data,
        }
        if viewer_id:
            detail_tasks["cand_edges"] = lambda: _fetch_follow_edges(sb, candidate_ids, limit=1500)
        detail = _run_parallel(detail_tasks)

        cand_fg: Dict[str, Set[str]] = {}
        cand_fr: Dict[str, Set[str]] = {}
        cand_edges = detail.get("cand_edges")
        if isinstance(cand_edges, tuple) and len(cand_edges) >= 4:
            cand_fg = cand_edges[2]
            cand_fr = cand_edges[3]

        cand_skills_map: Dict[str, List[str]] = {}
        cand_roles_map: Dict[str, List[str]] = {}
        for row in detail.get("skills") or []:
            uid = str(row.get("user_id") or "")
            sk = str(row.get("skill_name") or "").strip()
            if uid and sk:
                cand_skills_map.setdefault(uid, []).append(sk)
        for row in detail.get("playlists") or []:
            uid = str(row.get("user_id") or "")
            sk = str(row.get("skill_query") or "").strip()
            if uid and sk:
                cand_skills_map.setdefault(uid, []).append(sk)
        for row in detail.get("roles") or []:
            uid = str(row.get("user_id") or "")
            if uid:
                cand_roles_map[uid] = [str(r or "").strip() for r in (row.get("target_roles") or []) if r]

        scored: List[Tuple[tuple, RecommendedPeerItem, List[str]]] = []
        for summary in detail.get("summaries") or []:
            dedup_skills: List[str] = []
            seen_sk: Set[str] = set()
            for sk in cand_skills_map.get(summary.id, []):
                low = sk.lower()
                if low not in seen_sk:
                    seen_sk.add(low)
                    dedup_skills.append(sk)

            match = (
                _compute_skill_match(
                    viewer_skills=viewer_skills,
                    viewer_roles=viewer_roles,
                    target_skills=dedup_skills,
                    target_roles=cand_roles_map.get(summary.id, []),
                    viewer_avatar="",
                    viewer_name="",
                )
                if viewer_id
                else SkillMatchSummary(match_percent=0, match_label="Active Peer")
            )
            mutual_ids: List[str] = []
            if viewer_id and following_set:
                cand_net = cand_fg.get(summary.id, set()) | cand_fr.get(summary.id, set())
                mutual_ids = sorted((following_set & cand_net) - {viewer_id, summary.id})
            same_college = bool(viewer_college and summary.college and summary.college.lower() == viewer_college)
            label = (
                match.match_label
                if match.match_percent > 0
                else ("Same Campus" if same_college else "Active Peer")
            )
            item = RecommendedPeerItem(
                **summary.model_dump(),
                match_percent=match.match_percent,
                match_label=label,
                shared_skills=match.shared_skills[:4],
                top_skills=dedup_skills[:4],
                mutual_count=len(mutual_ids),
            )
            sort_key = (
                match.match_percent,
                len(mutual_ids),
                1 if same_college else 0,
                len(dedup_skills),
                summary.streak_days,
                summary.problems_solved,
                summary.total_xp,
            )
            scored.append((sort_key, item, mutual_ids[:3]))

        scored.sort(key=lambda trio: trio[0], reverse=True)
        top_entries = scored[:safe_limit]

        all_preview_ids = sorted({mid for _, _, mids in top_entries for mid in mids})
        preview_map: Dict[str, PublicMutualPreview] = {}
        if all_preview_ids:
            try:
                m_rows = (
                    sb.table("profiles")
                    .select("id, full_name, avatar_url")
                    .in_("id", all_preview_ids)
                    .execute()
                    .data
                    or []
                )
                for mr in m_rows:
                    mid = str(mr.get("id") or "")
                    if mid:
                        preview_map[mid] = PublicMutualPreview(
                            id=mid,
                            full_name=(mr.get("full_name") or "").strip(),
                            avatar_url=(mr.get("avatar_url") or "").strip(),
                        )
            except Exception as m_err:
                logger.debug(f"[SOCIAL] Skipping mutual avatar hydration safely: {m_err}")

        peers: List[RecommendedPeerItem] = []
        for _, item, mids in top_entries:
            if mids:
                item.mutual_avatars = [preview_map[mid] for mid in mids if mid in preview_map]
            peers.append(item)

        resp = RecommendedPeersResponse(
            viewer_skills_count=len(viewer_skills),
            peers=peers,
        )
        if use_cache:
            set_json(cache_key, resp.model_dump(), ttl_seconds=_SOCIAL_RECS_CACHE_TTL)
        return resp

    return run_singleflight(cache_key, _compute) if use_cache else _compute()


def nudge_friend(viewer_id: str, target_user_id: str) -> NudgeResponse:
    """Sends a rate-limited daily streak encouragement notification to a followed peer."""
    if not is_valid_uuid(target_user_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID format.")
    if viewer_id == target_user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot nudge yourself.")

    sb = _require_supabase()

    # Enforce social graph authorization: viewer must follow target before nudging
    _, _, fg_map, _ = _fetch_follow_edges(sb, [viewer_id], limit=1000)
    if target_user_id not in fg_map.get(viewer_id, set()):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Follow this learner before sending a streak nudge.",
        )

    today_utc = datetime.now(timezone.utc).date().isoformat()
    cutoff_iso = (datetime.now(timezone.utc) - timedelta(days=90)).isoformat()
    try:
        sb.table("user_nudges").insert(
            {
                "sender_id": viewer_id,
                "recipient_id": target_user_id,
                "nudge_date": today_utc,
            }
        ).execute()
    except Exception as err:
        err_msg = str(err).lower()
        if "duplicate key" in err_msg or "uq_user_nudges_daily" in err_msg or "23505" in err_msg:
            return NudgeResponse(
                success=False,
                already_nudged=True,
                message="You already sent a streak nudge today.",
            )
        if _is_schema_missing_err(err, "user_nudges"):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Social nudge table unavailable. Please run migration 20261215_add_social_friends_and_privacy.sql.",
            )
        logger.error(f"[SOCIAL] Failed saving streak nudge {viewer_id} -> {target_user_id}: {err}")
        raise HTTPException(status_code=500, detail="Failed to send streak nudge.")

    try:
        viewer_res = sb.table("profiles").select("full_name, username, avatar_url").eq("id", viewer_id).limit(1).execute()
        v_row = (viewer_res.data or [{}])[0] or {}
        actor_name = (v_row.get("full_name") or "").strip() or (v_row.get("username") or "A friend")
        actor_handle = derive_display_handle(v_row.get("username"), actor_name, viewer_id)
        actor_label = f"@{actor_handle}" if actor_name == actor_handle else f"{actor_name} (@{actor_handle})"
        dest_url = f"/u/{v_row['username']}" if v_row.get("username") else f"/u/{viewer_id}"
        send_notification(
            user_id=target_user_id,
            notification_type=NotificationType.STREAK.value,
            title="Study Streak Nudge",
            body=f"{actor_label} cheered you on — keep your learning streak alive today!",
            url=dest_url,
            metadata={
                "kind": "nudge",
                "sender_id": viewer_id,
                "actor_name": actor_name,
                "actor_avatar_url": (v_row.get("avatar_url") or "").strip(),
                "nudge_date": today_utc,
            },
            check_preferences=True,
        )
    except Exception as notify_err:
        logger.debug(f"[SOCIAL] Nudge notification skipped safely: {notify_err}")

    return NudgeResponse(
        success=True,
        already_nudged=False,
        message="Streak nudge sent!",
    )


def get_privacy_settings(user_id: str) -> SocialPrivacySettings:
    """Reads authenticated user's profile visibility preferences safely."""
    sb = _require_supabase()
    rows = _fetch_profile_rows_by_filter(
        sb,
        lambda cols: sb.table("profiles").select(cols).eq("id", user_id).limit(1),
    )
    if not rows:
        return SocialPrivacySettings()
    return _extract_privacy(rows[0])


def update_privacy_settings(user_id: str, payload: SocialPrivacyUpdateRequest) -> SocialPrivacySettings:
    """Updates authenticated user's social visibility toggles strictly scoped by JWT user ID."""
    sb = _require_supabase()
    updates = {
        k: v
        for k, v in payload.model_dump(exclude_unset=True).items()
        if v is not None
    }
    if not updates:
        return get_privacy_settings(user_id)

    try:
        res = sb.table("profiles").update(updates).eq("id", user_id).execute()
        row = (res.data or [{}])[0] or updates
        if _is_real_supabase(sb):
            _invalidate_social_caches(user_id, clear_public=True)
        return _extract_privacy(row)
    except Exception as err:
        if _is_schema_missing_err(err):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Privacy settings columns are not available. Please run migration 20261215_add_social_friends_and_privacy.sql.",
            )
        logger.error(f"[SOCIAL] Failed updating privacy settings for {user_id}: {err}")
        raise HTTPException(status_code=500, detail="Failed to update privacy settings.")
