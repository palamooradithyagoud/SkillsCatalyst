# Database & Supabase Architecture Audit — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Scope:** All `48` files in `supabase/migrations/` (`8,209` LOC), `16` files in `supabase/production/`, `backend/scripts/production_migration.sql`, `supabase/PRODUCTION_SCHEMA_AUDIT.md`, and all DB client / query / RPC call sites across `backend/` & `frontend/`.  
**Verification Boundary:** Live PostgreSQL `EXPLAIN ANALYZE`, actual live RLS policy evaluation, `pg_stat_statements` runtime timings, and live PgBouncer connection exhaustion were **`NOT TESTED`** (no isolated Supabase/PostgreSQL staging instance available; executing stress/schema tests against the live project referenced in `.env` was prohibited).

---

## Executive Summary & Category Scores

| Database Dimension | Score | Primary Rationale |
|---|---:|---|
| **Schema Design & Normalization** | **50 / 100** | Clean relational schemas in newer domains (`tasks`, `question_bank`, `payment_transactions`, `resume_builder`), **but** severe drift between `supabase/migrations/` and `supabase/production/`, missing base DDL in `supabase/migrations/`, JSONB anti-patterns (`learning_progress.completed_steps`), `TEXT` vs `UUID` `user_feedback.user_id`, dual legacy tables (`aptitude_*` + normalized `question_bank`; `resume_scores` + `resume_analyses`), `ON DELETE CASCADE` on security audit logs, and FK delete deadlock in `coupon_redemptions`. |
| **Query Optimization & Indexing** | **45 / 100** | Redis caching shields repeated reads for `tech_news` (15m), `events` (30m), `subscription_plans`, and `admin_permissions`, and `get_user_unified_profile` batches profile hydration cleanly. Heavily degraded by full-table scans (`admin.py:183`, `notification_service.py:491-619`, `event_service.py`, `scholarship_service.py`, `tech_news_service.py`), O(N×5) sequential notification loops, 16–22 DB queries per AI Mentor chat turn, video progress triple-writes, ~20+ redundant indexes, and missing composite indexes. |
| **Data Integrity & Transactions** | **50 / 100** | `claim_and_provision_payment` and `mentor_task_actions` enforce solid row locks/idempotency tokens, **but** missing `UNIQUE` constraints cause runtime `42P10` errors (`leetcode_progress`, `roadmap_progress`, `learning_progress`) and duplicate `user_subscriptions` rows; RPC skips `max_uses_per_user`/expiry and bypasses coupon exhaustion; `record_daily_login` reads without `FOR UPDATE`; `resume_builder_service.py:644` sends non-UUID `"analysis-<uuid>"` to a UUID PK; and non-atomic PostgREST fallbacks do unlocked RMW increments. |
| **Database Security (RLS, Grants, RPCs)** | **45 / 100** | Hardened `profiles`, `tasks`, `payment_transactions`, and normalized `question_bank` (`20261003`, `20261011`). Offset by unrevoked `SECURITY DEFINER` RPCs (`sync_past_due_tasks`, `record_daily_login`, `recalculate_user_level`), full-table `quiz_options.is_correct` & `aptitude_questions` answer-key leaks, mutable `search_path` triggers, client-writable `user_progress` streaks/XP, active `coupons` student enumeration, and `certificates` broad public listing. |
| **Scalability & Pooling (500 Active / 200 Logins)** | **45 / 100** | HTTPS PostgREST avoids `psycopg2` session bloat per worker, **but** per-worker sync `httpx.Client(max_connections=50)` shares threads with AnyIO's 40-thread pool (`main.py`, `tasks.py`, `moods.py` block the event loop!), uncached `profiles.role` + `payment_transactions` queries multiply login traffic, and multi-worker `--workers 2` splits in-memory caches and locks. |
| **Migration Hygiene & Disaster Recovery** | **25 / 100** | Clean replay from empty Postgres **fails** due to 11 duplicate `YYYYMMDD_` date prefixes, 5 out-of-order alphabetical dependencies, missing base table DDL, broken `job_description_hash` idempotency guard, and an unfiltered `UPDATE user_progress` wipe in `20260904`. Zero backup/PITR/restore scripts or RPO/RTO targets exist in the repo. |

---

## 1. Migration Hygiene & Schema Drift

### 1.1 Unreplayable Migration History (`supabase/migrations/`)
48 `.sql` files exist (`20260904`–`20261114`), with **no `supabase/config.toml`** and **no CI migration runner**. Because Postgres/Supabase CLI executes migrations lexicographically by filename:
1. **11 Duplicate `YYYYMMDD_` Date Prefixes (33 of 48 files):** Same-day migrations sort ASCII-alphabetically rather than chronologically by dependency.
2. **Five Verified Chronological Dependency Breaks:**
   - `20260906_fix_anon_permissions_and_rls.sql` (`f`) sorts **before** `20260906_welcome_email_events.sql` (`w`), yet L40–137 alter/grant/create RLS policies on `welcome_email_events`.
   - `20260922_create_payment_transactions_system.sql` (`p`) sorts **before** `20260922_create_subscription_and_entitlement_system.sql` (`s`), yet L13–14 declare FK references to `subscription_plans(id)` and `user_subscriptions(id)`.
   - `20260924_add_skillbits_discovery_indexes.sql` (`a`) and `20260924_add_skillbits_mux_pipeline.sql` (`a`) sort **before** `20260924_create_skillbits_foundation.sql` (`c`), altering/indexing `public.skillbits` before creation (and creating duplicate index `idx_skillbits_video_status`).
   - `20260925_create_course_lesson_media_storage.sql` (`l`) sorts **before** `20260925_create_course_system_foundation.sql` (`s`), yet declares FKs and RLS joins against `courses`, `course_modules`, `course_lessons`.
   - `20261114_create_resume_builder_and_job_optimization.sql` (`b`) sorts **before** `20261114_create_resume_series_and_versioning.sql` (`s`), yet references `public.resume_series(id)`.
3. **Missing Base Table DDL in `supabase/migrations/`:** Twelve legacy core tables (`user_academic_profile`, `user_coding_profiles`, `leetcode_progress`, `roadmap_progress`, `resume_scores`, `resume_analysis`, `saved_playlists`, `video_progress`, `learning_progress`, `user_schedule_notes`, `user_feedback`, `skills_cache`) were created via Dashboard SQL / `supabase/production/` (`09_*`, `10_*`, `15_*`), causing fresh migration replay to crash immediately.
4. **Broken Idempotency & Destructive Reset:** [20261114_create_resume_series_and_versioning.sql](../supabase/migrations/20261114_create_resume_series_and_versioning.sql#L102) checks `table_name = 'job_description_hash'` instead of `column_name = 'job_description_hash'`. [20260904_profile_zero_init_and_daily_streak.sql](../supabase/migrations/20260904_profile_zero_init_and_daily_streak.sql#L37-L42) executes an unguarded `UPDATE public.user_progress SET streak_days = 0, last_login_date = NULL, total_xp = 0, level = 0;`.
5. **Production vs Local Drift:** `supabase/PRODUCTION_SCHEMA_AUDIT.md:660-710` documents 9 live tables missing from local migrations (`courses`, `course_modules`, `course_lessons`, `lesson_content_blocks`, `quiz_questions`, `quiz_options`, etc. vs older state), while `supabase/production/` (`00`–`15`) lacks 15 newer tables (`tasks`, `subtasks`, `coupons`, `resume_analyses`, `resume_builder_*`, etc.) and 6 RPCs.

---

## 2. Schema Design, Constraints, Types & Foreign Key Bugs

| Issue | Evidence | Impact |
|---|---|---|
| **Missing `UNIQUE` Constraints Causing `42P10` & Duplicates** | `supabase/production/09_gamification_and_coding_progress.sql:41-82`; [20260922_create_subscription_and_entitlement_system.sql](../supabase/migrations/20260922_create_subscription_and_entitlement_system.sql#L46-L56); [20261020_durable_payment_recovery_rpc.sql](../supabase/migrations/20261020_durable_payment_recovery_rpc.sql#L27-L29) | `frontend/hooks/usePracticeSolvedState.ts:126,184,205` and `frontend/lib/api/progress.ts:94,222` execute PostgREST `ON CONFLICT` upserts on `(user_id, company_slug, question_id)`, `(user_id, roadmap_id, node_id)`, and `(session_id, skill_name)` where `09_*.sql` lacks corresponding `UNIQUE` constraints (`42P10` errors unless added manually out-of-band). `user_subscriptions` lacks a partial unique index for 1 active subscription per `user_id`; `subscription_events.provider_event_id` creates a non-unique index despite `subscription_service.py:575` catching constraint `uq_subscription_events_provider_event_id`. |
| **UUID/TEXT Type Mismatches** | `15_telemetry_and_system_cache.sql:27`; `20261011:246,253`; [resume_builder_service.py](../backend/services/resume_builder_service.py#L644) | `user_feedback.user_id` is `TEXT` (storing guest IDs too) while `20261011` RLS compares `auth.uid() = user_id` (`uuid = text` operator mismatch — identical to `ERROR: 42883` visible in user's Supabase Studio screenshot). Meanwhile `resume_builder_service.py:644` sends `"analysis-" + uuid` to UUID column `resume_analyses.id`. |
| **Non-Existent Columns Selected** | [notification_service.py](../backend/services/notification_service.py#L539), [notification_service.py](../backend/services/notification_service.py#L619) | `notify_new_scholarship` selects `branch, graduation_year, gender, category` from `profiles` (none of `branch`, `graduation_year`, `category` exist on `profiles`), failing silently; `process_streak_reminders` selects `last_login_date` absent from `production_migration.sql:47-56`. |
| **FK Delete Traps & Audit Log Loss** | `20261026_owner_admin_permissions_and_audit.sql:40-41`; `20261021:81-83` | `admin_role_audit_logs.actor_id/target_id` use `ON DELETE CASCADE`, erasing audit history on user deletion. `coupon_redemptions.user_id` uses `ON DELETE CASCADE` while `payment_transaction_id` uses `ON DELETE RESTRICT`, triggering FK violation `23503` on account deletion cascades. |
| **JSONB Bloat & Redundant Schemas** | `09_gamification_and_coding_progress.sql:77`; `resume_analyses`; `courses` | `learning_progress.completed_steps` stores nested playlist arrays updated via RMW alongside normalized `video_progress`. Legacy `resume_scores` + `resume_analysis` coexist with `resume_analyses`; legacy `aptitude_*` coexists with `20261003` question bank; dormant `courses` tables sit unmounted. |

---

## 3. Indexes, Full-Table Scans & N+1 Query Hotspots

### 3.1 Missing & Redundant Indexes
- **Duplicate / Redundant Indexes (~20+ pairs):** Exact duplicate name `idx_skillbits_video_status` (`20260924_add_skillbits_discovery_indexes.sql:12` vs `20260924_add_skillbits_mux_pipeline.sql:25`), plus duplicate single-column indexes mirroring existing `UNIQUE` indexes or leftmost prefixes of composite indexes across `subscription_plans`, `plan_entitlements`, `payment_transactions`, `mux_webhook_events`, `tasks`, `subtasks`, `admin_permissions`, `resume_analyses`, `resume_builder_documents`, `courses`, and `question_bank` tables — adding write overhead for zero query benefit.
- **Missing Indexes on Active Hot Paths:**
  - `learning_progress(session_id, skill_name)` (currently only `user_id` indexed in `09_*.sql:83`, forcing sequential scans during guest/session upserts).
  - `user_progress(streak_days)` partial index `WHERE streak_days > 0` (`notification_service.py:619`).
  - `profiles(role)` (scanned by `admin.py:183` and admin RLS subqueries).
  - Composite indexes on `leetcode_progress(user_id, company_slug, question_id)` and `roadmap_progress(user_id, roadmap_id, node_id)`.

### 3.2 Full-Table Scans, N+1 Loops & Write Amplification
- **Unbounded Scans:** `admin.py:183` downloads all `profiles` rows to count roles in Python; `event_service.py`, `scholarship_service.py`, `tech_news_service.py` fetch all published rows before Python-side windowing/slicing; `notification_service.py:491-541,619` downloads all `profiles`, disabled preferences, and active-streak rows into memory; `subscription_service.py:128-134` selects all `user_subscriptions` rows per user without `LIMIT 1`.
- **N+1 Sequential Storms:**
  - `notification_service.py:310-346` (`send_bulk_notifications`) iterates sequentially per recipient issuing 4–5 PostgREST calls + Web Push HTTP calls (`~2,500` serial HTTP calls for just 500 students!).
  - `admin.py:252-263` issues N+1 `get_user_permissions` calls on uncached admin/owner rows.
  - `ai_mentor.py:510-544` + `context_aggregator.py:537-546` execute **16–22 PostgREST reads + 4 writes** per single student AI Mentor chat turn!
- **Triple-Write Video Sync Amplification (`frontend/lib/api/progress.ts:16-99,146-227` & `remoteSync.ts:75-148`):** A single video completion triggers (1) FastAPI backend write (`video_progress` + `learning_progress` + `user_progress`), PLUS (2) direct browser PostgREST `video_progress` upsert, PLUS (3) direct browser `learning_progress` SELECT + JSONB `completed_steps` RMW update — amplifying DB write IOPS 3x–5x.

### 3.3 Estimated Database Reads & Writes per Major Feature

| Feature | Reads / Action | Writes / Action | Primary Drivers |
|---|---:|---:|---|
| **Login / App Load** | 2–4 (+1 Auth `getUser`) | 3–6 | Browser upserts (`user_academic_profile`, `user_progress`, `user_coding_profiles`), welcome email check, `profiles.role` + `admin_permissions` miss. |
| **Dashboard Load** | 6–8 | 0 | 6 queries across `saved_playlists`, `video_progress`, `user_coding_profiles`, `user_academic_profile`, `user_progress`, `resume_scores`. |
| **Profile View** | 1 (RPC) or 12–13 (fallback) | 1–3 | `get_user_unified_profile` RPC vs 12 fallback/direct browser queries (`frontend/lib/api/profile.ts:427-440`). |
| **Learning / Video Sync (per 10s)** | 2–4 | 4–6 | Triple-write across FastAPI + browser PostgREST `video_progress` + JSONB `learning_progress`. |
| **Scholarships / Events / Tech News** | 0 (Redis HIT) / 1–2 (MISS) | 0 | 15m/30m Redis caches (`tech_news` / `events`); full-table scan on cache miss. |
| **AI Mentor Chat Turn** | **16–22** | **4–6** | Context aggregator + personalization + tasks + recent history + assistant/user message persistence + auth/entitlement. |
| **Tasks & Moods** | 1 | 1 | Direct browser `supabase.from` or blocking `async def` FastAPI routes. |
| **Checkout & Webhook** | 2–4 | 3–5 | Order insert + `claim_and_provision_payment` RPC (or 6–9 HTTP calls on fallback). |

---

## 4. Concurrency, Pooling & Capacity Modeling (200 Logins / 500 Active)

### 4.1 Connection Pool Architecture
- Backend communicates exclusively via **`supabase==2.31.0` over HTTPS PostgREST** (zero `psycopg2`/`asyncpg` direct SQL pool).
- [supabase_service.py](../backend/services/supabase_service.py#L115-L158) instantiates one module-level synchronous `httpx.Client` per OS worker (`http2=False`, `max_connections=50`, `max_keepalive_connections=20`, `timeout=6.0s`, `connect=3.0s`), shared by AnyIO's 40 worker threads, `_DASHBOARD_EXECUTOR(10)`, `_PROFILE_EXECUTOR(24)` (`_FALLBACK_SEMAPHORE=3`), and `_CONTEXT_EXECUTOR(8)`. Note that `get_supabase(force_refresh=True)` replaces the global client without closing the previous `httpx.Client` (potential FD leak on transient drops).
- Frontend `@supabase/ssr` also calls Supabase Auth (`/auth/v1/user`) and PostgREST (`/rest/v1/*`) directly from user browsers, outside FastAPI pooling/rate-limit control.

### 4.2 Analytical Bottlenecks Under 200 Logins & 500 Active Students
1. **200 Near-Simultaneous Logins:** Fires ~200 browser `getUser()` Auth calls (`auth.tsx:328`), ~600 direct browser PostgREST upserts + 3x `syncDailyLoginStreak` (`auth.tsx:160`, `login/page.tsx:415`, `dashboard/page.tsx:63`), and 400–600 backend API hits. Under this spike:
   - Missing `app_metadata.role` triggers synchronous `profiles` + `admin_permissions` queries inside `require_authenticated_user` (`auth_service.py:81,319`), while free-tier cache misses trigger `payment_transactions` queries (`subscription_service.py:211`).
   - Isolated local testing measured `150.1 RPS` (`p95 = 1,225 ms`) on HS256 fast path at 15ms mock DB RTT, collapsing to **`62.1 RPS` (`p95 = 3,108 ms`)** when tokens require remote Auth lookup at just 60ms RTT — meaning real GoTrue burst throttling & live PostgREST latency will produce cascading timeouts/401 logouts unless client `getUser()` and per-request DB role lookups are eliminated.
2. **500 Concurrently Active Students:**
   - **Blocking `async def` Handlers:** `tasks.py`, `moods.py`, `learning.py:321`, `subscriptions.py:62` (`phonepe_webhook`), `resume.py`, and `skillbits_service.py` execute sync PostgREST calls directly on uvicorn's single asyncio event loop, stalling up to `6.0s` per timeout (`12.1s` with `GET` retry) across all clients on that worker.
   - **Pool Exhaustion:** Just 50 concurrent AI Mentor turns trigger ~900–1,100 DB queries, saturating 100 `httpx` sockets (2 workers) and AnyIO threads.
   - **First-Time Buyer & Coupon Races:** `claim_and_provision_payment` ([20261022_payment_integrity_and_recovery.sql](../supabase/migrations/20261022_payment_integrity_and_recovery.sql#L143-L148)) performs `FOR UPDATE` on `user_subscriptions` which locks **0 rows** when the user has no existing row and lacks a `UNIQUE (user_id)` index — allowing concurrent checkouts to insert duplicate active subscriptions.

---

## 5. Backups, Plan Constraints & Disaster Recovery

- **Supabase Plan Evidence:** User-attached Supabase Studio screenshot (`media_1796576482125_4ee90a7f.jpg`, project ref matching `.env` config) displays **`FREE`** tier (`zzjxprhapptjoziwdcro`). Supabase Free tier enforces 500 MB DB storage ceiling, inactivity pausing, ~15–60 direct Postgres / limited PgBouncer pool capacity, **zero daily automated backups**, and **no Point-in-Time Recovery (PITR)**.
- **DR Scripts / RPO / RTO:** **ZERO** backup scripts (`pg_dump`), restore tests, PITR runbooks, or RPO/RTO definitions exist in the repository (`Score: 25/100`).
- **Destructive Script Risk:** [delete_all_auth_users.py](../backend/scripts/delete_all_auth_users.py#L11-L30) targets the Supabase Auth admin deletion API with `.env` URLs and **no confirmation prompt or non-production environment safeguard**.
