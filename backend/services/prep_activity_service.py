"""
backend/services/prep_activity_service.py
Aggregates daily Aptitude, Logical Reasoning, and Verbal Ability practice sessions
for both /analytics and peer /u/[username] FocusCity visualizations.

Security & Performance Guarantees:
- Explicit column projections only (zero `select("*")`).
- Batched `.in_("id", ...)` topic resolution (zero N+1 queries).
- Derived strictly from user practice tables (never mixes private PII).
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
import logging
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger("skillscatalyst.prep_activity")

CATEGORY_LABELS: Dict[str, str] = {
    "aptitude": "Aptitude",
    "reasoning": "Reasoning",
    "verbal": "Verbal Ability",
}
BUCKET_ORDER: Dict[str, int] = {"aptitude": 0, "reasoning": 1, "verbal": 2}


def resolve_prep_category_bucket(slug_or_name: Optional[str]) -> Optional[str]:
    """Maps a category slug or display name into aptitude | reasoning | verbal."""
    text = str(slug_or_name or "").strip().lower()
    if not text:
        return None
    if "reason" in text or "logic" in text:
        return "reasoning"
    if "verbal" in text or "english" in text or "grammar" in text:
        return "verbal"
    if "aptitude" in text or "quant" in text or "math" in text:
        return "aptitude"
    return None


def _extract_date_and_hhmm(raw_ts: Any) -> tuple[Optional[str], Optional[str]]:
    if not raw_ts:
        return None, None
    s = str(raw_ts).strip()
    if len(s) < 10:
        return None, None
    date_part = s[:10]
    try:
        datetime.strptime(date_part, "%Y-%m-%d")
    except ValueError:
        return None, None
    hhmm = s[11:16] if len(s) >= 16 and s[10] in ("T", " ") and ":" in s[11:16] else None
    return date_part, hhmm


def aggregate_prep_focus_days(
    *,
    question_attempts: List[Dict[str, Any]],
    question_topic_map: Dict[str, str],
    topic_bucket_by_id: Dict[str, str],
    aptitude_attempts: List[Dict[str, Any]],
    apt_topic_bucket: Dict[int, str],
    topic_progress: Optional[List[Dict[str, Any]]] = None,
    days_back: int = 90,
) -> List[Dict[str, Any]]:
    """Groups raw placement prep attempts into daily Aptitude, Reasoning, and Verbal sessions."""
    cutoff_date = (datetime.now(timezone.utc) - timedelta(days=days_back)).strftime("%Y-%m-%d")

    # (date_str, bucket) -> {"seconds": int, "attempts": int, "solved": int, "earliest": str}
    daily: Dict[tuple[str, str], Dict[str, Any]] = {}

    def _record(date_str: Optional[str], hhmm: Optional[str], bucket: str, seconds: int, is_correct: bool, count: int = 1, solved_override: Optional[int] = None) -> None:
        if not date_str or date_str < cutoff_date:
            return
        key = (date_str, bucket)
        slot = daily.setdefault(key, {"seconds": 0, "attempts": 0, "solved": 0, "earliest": ""})
        slot["seconds"] += max(0, int(seconds or 0))
        slot["attempts"] += max(0, int(count or 0))
        if solved_override is not None:
            slot["solved"] += max(0, int(solved_override))
        elif is_correct:
            slot["solved"] += max(0, int(count or 1))
        if hhmm and (not slot["earliest"] or hhmm < slot["earliest"]):
            slot["earliest"] = hhmm

    for row in question_attempts or []:
        date_str, hhmm = _extract_date_and_hhmm(row.get("attempted_at"))
        tid = question_topic_map.get(str(row.get("question_id") or ""))
        bucket = topic_bucket_by_id.get(tid or "", "aptitude")
        _record(
            date_str,
            hhmm,
            bucket,
            int(row.get("time_taken_seconds") or 0),
            bool(row.get("is_correct")),
        )

    for row in aptitude_attempts or []:
        date_str, hhmm = _extract_date_and_hhmm(row.get("attempted_at"))
        raw_tid = row.get("topic_id")
        try:
            bucket = apt_topic_bucket.get(int(raw_tid), "aptitude") if raw_tid is not None else "aptitude"
        except (TypeError, ValueError):
            bucket = "aptitude"
        _record(
            date_str,
            hhmm,
            bucket,
            int(row.get("time_taken_seconds") or 0),
            bool(row.get("is_correct")),
        )

    # Backfill days from user_topic_progress only when no granular attempt rows exist for that (date, bucket)
    for utp in topic_progress or []:
        date_str, hhmm = _extract_date_and_hhmm(utp.get("last_practiced_at"))
        if not date_str or date_str < cutoff_date:
            continue
        bucket = topic_bucket_by_id.get(str(utp.get("topic_id") or ""), "aptitude")
        if (date_str, bucket) in daily:
            continue
        att_cnt = max(0, int(utp.get("attempted_count") or 0))
        sol_cnt = max(0, int(utp.get("solved_count") or 0))
        if att_cnt > 0 or sol_cnt > 0:
            _record(
                date_str,
                hhmm,
                bucket,
                int(utp.get("total_time_seconds") or 0),
                sol_cnt > 0,
                count=max(att_cnt, sol_cnt),
                solved_override=sol_cnt,
            )

    by_date: Dict[str, List[Dict[str, Any]]] = {}
    for (date_str, bucket), stats in daily.items():
        attempts = max(stats["attempts"], stats["solved"])
        if attempts <= 0:
            continue
        minutes = max(1, round(stats["seconds"] / 60))
        label = CATEGORY_LABELS.get(bucket, "Aptitude")
        session: Dict[str, Any] = {
            "id": f"{date_str}-{bucket}",
            "title": f"{label} ({stats['solved']}/{attempts} solved)",
            "minutes": minutes,
            "category": bucket,
            "questions": attempts,
        }
        if stats["earliest"]:
            session["startedAt"] = stats["earliest"]
        by_date.setdefault(date_str, []).append(session)

    result: List[Dict[str, Any]] = []
    for date_str in sorted(by_date.keys()):
        sessions = sorted(by_date[date_str], key=lambda s: BUCKET_ORDER.get(s.get("category", "aptitude"), 9))
        result.append({"date": date_str, "sessions": sessions})
    return result


def fetch_user_prep_focus_days(sb: Any, user_id: str, days_back: int = 90) -> List[Dict[str, Any]]:
    """Queries placement prep attempt tables in parallel and returns daily FocusCity sessions."""
    cutoff_iso = (datetime.now(timezone.utc) - timedelta(days=days_back)).isoformat()
    tasks: Dict[str, Callable[[], Any]] = {
        "question_attempts": lambda: (
            sb.table("question_attempts")
            .select("question_id, is_correct, time_taken_seconds, attempted_at")
            .eq("user_id", user_id)
            .gte("attempted_at", cutoff_iso)
            .limit(1000)
            .execute()
            .data
        ),
        "aptitude_attempts": lambda: (
            sb.table("user_aptitude_attempts")
            .select("topic_id, question_id, is_correct, time_taken_seconds, attempted_at")
            .eq("user_id", user_id)
            .gte("attempted_at", cutoff_iso)
            .limit(1000)
            .execute()
            .data
        ),
        "topic_progress": lambda: (
            sb.table("user_topic_progress")
            .select("topic_id, attempted_count, solved_count, total_time_seconds, last_practiced_at")
            .eq("user_id", user_id)
            .limit(200)
            .execute()
            .data
        ),
        "topics": lambda: sb.table("topics").select("id, category_id, slug, name").limit(200).execute().data,
        "categories": lambda: sb.table("categories").select("id, slug, name").limit(50).execute().data,
        "apt_topics": lambda: sb.table("aptitude_topics").select("id, category_id, slug, topic_name").limit(200).execute().data,
        "apt_categories": lambda: sb.table("aptitude_categories").select("id, slug, category_name").limit(50).execute().data,
    }

    data: Dict[str, Any] = {}
    with ThreadPoolExecutor(max_workers=len(tasks)) as pool:
        future_map = {pool.submit(fn): key for key, fn in tasks.items()}
        for fut in as_completed(future_map):
            key = future_map[fut]
            try:
                data[key] = fut.result() or []
            except Exception as err:
                logger.warning(f"Prep focus query '{key}' failed cleanly: {err}")
                data[key] = []

    cat_bucket_by_id: Dict[str, str] = {}
    for cat in data.get("categories") or []:
        cid = str(cat.get("id") or "")
        bucket = resolve_prep_category_bucket(cat.get("slug") or cat.get("name"))
        if cid and bucket:
            cat_bucket_by_id[cid] = bucket

    topic_bucket_by_id: Dict[str, str] = {}
    for topic in data.get("topics") or []:
        tid = str(topic.get("id") or "")
        bucket = cat_bucket_by_id.get(str(topic.get("category_id") or "")) or resolve_prep_category_bucket(
            topic.get("slug") or topic.get("name")
        )
        if tid and bucket:
            topic_bucket_by_id[tid] = bucket

    apt_cat_bucket: Dict[int, str] = {}
    for ac in data.get("apt_categories") or []:
        aid = ac.get("id")
        bucket = resolve_prep_category_bucket(ac.get("slug") or ac.get("category_name"))
        if aid is not None and bucket:
            apt_cat_bucket[int(aid)] = bucket

    apt_topic_bucket: Dict[int, str] = {}
    for at in data.get("apt_topics") or []:
        atid = at.get("id")
        acid = at.get("category_id")
        if atid is not None and acid is not None and int(acid) in apt_cat_bucket:
            apt_topic_bucket[int(atid)] = apt_cat_bucket[int(acid)]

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
            logger.warning(f"Failed batch loading question topic mappings: {err}")

    return aggregate_prep_focus_days(
        question_attempts=qa_rows,
        question_topic_map=question_topic_map,
        topic_bucket_by_id=topic_bucket_by_id,
        aptitude_attempts=data.get("aptitude_attempts") or [],
        apt_topic_bucket=apt_topic_bucket,
        topic_progress=data.get("topic_progress") or [],
        days_back=days_back,
    )
