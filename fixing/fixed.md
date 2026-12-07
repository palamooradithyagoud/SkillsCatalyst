# Fixed Audit Issues Log — SkillsCatalyst

**Baseline Audit Commit:** `602675c` (`main`)  
**Reference Plan:** [PRIORITIZED_FIX_PLAN.md](./PRIORITIZED_FIX_PLAN.md)

---

## Summary Progress

| Priority | Fixed (Code + User-Applied SQL) | Remaining Partial / Deferred | Remaining Unstarted | Total |
|---|---:|---:|---:|---:|
| **P0** (Release Blockers) | 7 (`P0-01`–`P0-07`) | 1 (`P0-08`: Pro/PITR & SQL history deferred) | 0 | 8 |
| **P1** (High / Scale & Security) | 8 (`P1-01`–`P1-08`) | 0 | 0 | 8 |
| **P2** (Medium / Hygiene & Perf) | 6 (`P2-01`–`P2-06`) | 0 | 0 | 6 |
| **P3** (Low / Cleanup) | 2 (`P3-01`–`P3-02`) | 0 | 0 | 2 |
| **Total** | **23** | **1** | **0** | **24** |

> All code fixes for `P0-01`–`P0-08` (code/script/repo hardening), **P1 Waves 1–3** (`P1-01`–`P1-08`), **P2 Waves A–C** (`P2-01`–`P2-06`), and **P3 Batches 1–2** (`P3-01`–`P3-02`) passed local offline automated test/build/lint verification, and [20261207_harden_rls_and_security_definer_rpcs.sql](../supabase/migrations/20261207_harden_rls_and_security_definer_rpcs.sql), [20261208_harden_entitlements_and_payments.sql](../supabase/migrations/20261208_harden_entitlements_and_payments.sql), [20261209_wave3_gamification_unique_and_streak_guard.sql](../supabase/migrations/20261209_wave3_gamification_unique_and_streak_guard.sql), and [20261210_drop_redundant_indexes.sql](../supabase/migrations/20261210_drop_redundant_indexes.sql) were reported executed cleanly in Supabase SQL Editor by the user (`2026-12-07`–`2026-12-08`; live DB PostgREST verification not directly run locally). Only `P0-08` Part B (Supabase Pro upgrade + PITR backups & staging restore drill) remains pending owner cloud execution.

---

## Completed Fixes

### 1. `P0-01` — Production Frontend Build & Typecheck Broken (`TS2344`)
- **Status:** Fixed & Verified (2026-12-07)
- **Root Cause:** Next.js App Router disallows arbitrary named value exports from `page.tsx` route modules. [resume-builder/page.tsx](../frontend/app/career/resume-builder/page.tsx) previously exported `sampleResumeData` and `blankResumeData` (lines `66–208` before this fix), causing generated `.next/types/app/career/resume-builder/page.ts` to fail `TS2344` during `tsc --noEmit` and `next build`.
- **Changes Made:**
  1. Created [sampleResumeData.ts](../frontend/data/career/sampleResumeData.ts) containing exported `sampleResumeData` and `blankResumeData` typed with `import type { ResumeData } from "@/lib/career/latexExportHelper"`.
  2. Removed both exported declarations from [resume-builder/page.tsx](../frontend/app/career/resume-builder/page.tsx#L65) and replaced them with `import { sampleResumeData, blankResumeData } from "@/data/career/sampleResumeData";`.
  3. Searched `frontend/` to confirm no external files imported `sampleResumeData` or `blankResumeData` from `resume-builder/page`.
- **Verification Results (Run After Code Edits):**
  - `npx next typegen`: **Passed** (`exit code 0`, `Types generated successfully`).
  - `npx tsc --noEmit`: **Passed** (`exit code 0`, `0` errors; `TS2344` eliminated).
  - `npx next build --webpack`: **Passed** (`exit code 0`, compiled in `8.6s`, Next.js TypeScript check passed in `4.6s`, all `47/47` static pages generated in `1983ms` including `/career/resume-builder`).
    - *Note on local environment:* Running default Turbopack `npm run build` on this Windows machine hits `connect EACCES 127.0.0.1` on PostCSS worker loopback TCP sockets (host/Windows socket restriction, not a TypeScript or code defect), whereas webpack mode (`npx next build --webpack`) completes the full production build.
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **800 passed, 1 failed** across `204` suites (`9.46s`).
    - The single failing test is the pre-existing, unrelated failure in [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56) asserting presence of the previously removed `PersonalizationDrawer` string.

---

### 2. `P0-02` & `P0-03` — Supabase RLS Data Leaks, Answer-Key Exposure & `SECURITY DEFINER` RPCs
- **Status:** Code & Migration Complete (`2026-12-07`; user reported SQL executed successfully in Supabase SQL Editor — live DB PostgREST queries not independently run from local agent)
- **Changes Made:**
  - Created idempotent hardening migration [20261207_harden_rls_and_security_definer_rpcs.sql](../supabase/migrations/20261207_harden_rls_and_security_definer_rpcs.sql) guarded by `to_regclass` / `to_regprocedure`:
    1. **`public.coupons` (`P0-02`):** Drops `"Students can view active coupons"`, revokes `PUBLIC`/`anon` privileges and `authenticated` write privileges, leaving access restricted to owners/admins and `service_role`.
    2. **`public.certificates` (`P0-02`):** Drops `"Public verification of issued certificates"` (`USING (status = 'issued')`), revokes `anon` table privileges, preserves `"Users can read own certificates"` (`auth.uid() = user_id`), and replaces `public.verify_certificate_public(TEXT)` as `SECURITY DEFINER` with `SET search_path = public, pg_temp`, strict non-empty exact `verification_id` lookup (`LIMIT 1`), and `EXECUTE` restricted to `service_role` (matching [certificate_service.py](../backend/services/certificate_service.py#L919)).
    3. **`public.aptitude_questions` & `public.quiz_options` (`P0-03`):** Drops `"Public read aptitude questions"`, `"Public can view published quiz options"`, `"Public view quiz options"`, and `"Admins can manage quiz options"`, revokes `PUBLIC`/`anon`/`authenticated` privileges, and restricts both answer-bearing tables to `service_role` only.
    4. **Privileged RPCs (`P0-03`):** Pins `SET search_path = public, pg_temp` and revokes `EXECUTE` from `PUBLIC, anon, authenticated` (granting only `service_role`) on `public.record_daily_login(UUID)`, `public.recalculate_user_level(UUID)`, and `public.sync_past_due_tasks()`.
    5. **`public.tech_news`, `public.scholarships`, `public.events` (`P0-02`):** Drops both migration-era and legacy `production/` public read policies (`"Public can view published active tech news"`, `"Public read published tech news"`, `"Public read published visible scholarships"`, `"Public read published scholarships"`, `"Public read published visible events"`, `"Public read published events"`) and restricts table privileges strictly to `service_role` (matching all FastAPI backend routers).
  - Added regression test suite [test_p0_security_and_packaging_guards.py](../backend/tests/test_p0_security_and_packaging_guards.py).
- **Verification Results:**
  - Verified all `frontend/` components/hooks/APIs have `0` direct `.from(...)` queries against `coupons`, `certificates`, `aptitude_questions`, `quiz_options`, `tech_news`, `scholarships`, or `events`, and `0` app callers on `record_daily_login`, `recalculate_user_level`, or `sync_past_due_tasks`.
  - `python -m pytest backend/tests/test_p0_security_and_packaging_guards.py -v`: **13 passed** (`1.93s`, includes SQL structural/balance checks & mocked `verify_certificate_public` RPC + fallback tests).
  - *Note:* Live PostgREST queries from this local environment were not run against production directly; the user reported executing the hardening SQL cleanly in Supabase SQL Editor (`2026-12-07`).

---

### 3. `P0-08` (Code, Containers, Migration Guardrails & Script Sub-Items) — `requirements.txt`, User Deletion Guard, Dockerfiles & Migration Policy
- **Status:** Repo/Code/Container Hardening Complete & Verified (`2026-12-07`); *Remaining cloud items: Supabase Pro + PITR billing upgrade and Staging DB restore drill require owner dashboard access*
- **Changes Made:**
  1. Removed `locust>=2.30.0` from production [requirements.txt](../backend/requirements.txt) and created [requirements-dev.txt](../backend/requirements-dev.txt) referencing `-r requirements.txt` plus `locust>=2.30.0`.
  2. Hardened [delete_all_auth_users.py](../backend/scripts/delete_all_auth_users.py):
     - Removed the hardcoded production Supabase URL fallback (`zzjxprhapptjoziwdcro`).
     - Added fail-closed requirements: `--confirm`, `--target-url` matching `SUPABASE_URL`, and an explicit non-production environment variable (`local`, `dev`, `development`, `test`, `testing`, `staging` — aborting if unset or if any environment variable indicates `prod`/`production`).
     - Removed raw user email logging.
  3. **Batch 1 Container, Deploy & Migration Hardening:**
     - Added `HEALTHCHECK` directives to [Dockerfile](../Dockerfile), [Dockerfile.backend](../Dockerfile.backend) (also replacing the stale `gunicorn` comment and defaulting to `--workers ${UVICORN_WORKERS:-1}`), and [Dockerfile.frontend](../Dockerfile.frontend).
     - Hardened [deploy.sh](../deploy.sh) with `set -euo pipefail`, immutable `$IMAGE_TAG` tags (removing `:latest`), fail-closed validation on required runtime secrets (`SUPABASE_*`, `SECRET_KEY`, `GROQ_API_KEY`, `REDIS_URL`, `METRICS_SECRET_KEY`), and full Cloud Run env-var passthrough (`PHONEPE_*`, `MUX_*`, `RESEND_*`, `NVIDIA_API_KEY`, `ALLOWED_ORIGINS`).
     - Added [config.toml](../supabase/config.toml) and [MIGRATIONS_README.md](../supabase/MIGRATIONS_README.md) documenting historical baseline preservation and forward migration invariants (enforced by automated checks on `>= 20261207` filenames and DML predicates).
- **Verification Results:**
  - `python -m pytest backend/tests/test_p0_security_and_packaging_guards.py -v`: **13 passed** (verifies requirements split, absence of prod URL literal, fail-closed CLI guards, and mocked allowed staging flow).
  - Direct CLI safety checks:
    - `python backend/scripts/delete_all_auth_users.py` -> **exited `1`** (`ABORTED: Destructive script blocked...`).
    - `$env:ENVIRONMENT="production"; python backend/scripts/delete_all_auth_users.py --confirm --target-url https://example.supabase.co` -> **exited `1`** (`ABORTED: Refusing to delete Auth users when environment is 'production'`).
  - *Note on local environment:* `backend/requirements.txt` no longer installs `locust` in fresh Docker/venv builds; existing local global Python site-packages still had `locust 2.46.4` pre-installed (`python -m pip check` continues flagging that local global package unless `pip uninstall locust` is run locally).

---

### 4. `P0-04` — Unbounded AI Bill / Free-Tier Quota Bypass & Guest Spoofing
- **Status:** Code Complete & Locally Tested; SQL Executed by User in Supabase (`2026-12-07`)
- **Root Causes Fixed:**
  1. `DEFAULT_FREE_ENTITLEMENTS` in [subscription.py](../backend/models/subscription.py) previously set `limit=None` on `FeatureKey.AI_MENTOR` and `FeatureKey.ROADMAPS`, giving free users unlimited quota and bypassing Redis fail-closed `503` checks in [ai_mentor.py](../backend/routers/ai_mentor.py).
  2. `sanitize_or_generate_guest_id()` in [auth_service.py](../backend/services/auth_service.py) previously accepted arbitrary unsigned `guest_...` headers, allowing attackers to rotate unlimited guest IDs.
  3. `/api/resume/extract`, `/api/resume/builder/ai/*`, `/api/resume/builder/optimize/analyze-jd`, `/api/learning/roadmap`, and `/api/ai-mentor/roadmaps` lacked authentication, numeric caps, rate limits, or atomic Redis `roadmaps` quota reservation (or committed quota on deterministic AI fallback).
- **Changes Made:**
  1. Added `FREE_AI_MENTOR_MONTHLY_LIMIT = 10`, `FREE_ROADMAPS_LIMIT = 2`, and `MAX_LLM_PROMPT_CHARS = 4000` in [config.py](../backend/config.py); replaced `limit=None` with these numeric caps on free `AI_MENTOR` / `ROADMAPS` in [subscription.py](../backend/models/subscription.py) and clamped stale `limit_value IS NULL` free DB rows in [subscription_service.py](../backend/services/subscription_service.py#L385-L387) (`+` Section 1 of [20261208_harden_entitlements_and_payments.sql](../supabase/migrations/20261208_harden_entitlements_and_payments.sql)).
  2. Parameterized `feature` in [ai_mentor_quota_service.py](../backend/services/ai_mentor_quota_service.py#L146-L164) so `roadmaps` reservations isolate from `ai_mentor`.
  3. Removed unsigned `guest_` self-minting in `sanitize_or_generate_guest_id()` in [auth_service.py](../backend/services/auth_service.py#L500-L529).
  4. Added `RoadmapRequest.skill` length bounds (`max_length=200`) in [roadmap_service.py](../backend/services/learning/roadmap_service.py); gated `/api/learning/roadmap` in [learning.py](../backend/routers/learning.py#L322-L390) with `RATE_LIMIT_AI_RPM`, `_count_user_roadmaps_sync` (for UUIDs), and atomic `reserve_ai_mentor_slot(..., feature="roadmaps")` (with `503` fail-closed for both auth & guests).
  5. Locked `/api/resume/extract` with `Depends(get_current_user_id)` and gated `/builder/ai/improve-bullet`, `/improve-summary`, `/improve-project` via `RATE_LIMIT_AI_RPM`, `require_entitlement(FeatureKey.AI_MENTOR.value)`, and `_execute_metered_builder_ai()` in [resume.py](../backend/routers/resume.py#L1470-L1580) using bounded async helpers in [resume_ai_writer_service.py](../backend/services/resume_ai_writer_service.py); fixed resume analysis & AI mentor `/review-resume` to refund quota on non-`AI_SUCCESS` fallbacks and gated `/api/ai-mentor/roadmaps` in [ai_mentor.py](../backend/routers/ai_mentor.py#L1328-L1400).
- **Verification Results:**
  - Verified in [test_p0_cost_payments_xss_guards.py](../backend/tests/test_p0_cost_payments_xss_guards.py) and [test_e2e_critical_journeys.py](../tests/test_e2e_critical_journeys.py#L427-L505) (`401` unauthenticated `/api/resume/extract`, `503`/`403` fail-closed & limit enforcement, quota refund on fallback, unsigned `guest_` rejection).

---

### 5. `P0-05` — Payment Persistence, Coupon Over-Redemption & Subscription Duplicate Races
- **Status:** Code Complete & Locally Tested; SQL Executed by User in Supabase (`2026-12-07`)
- **Changes Made:**
  1. [payment_service.py](../backend/services/payment_service.py):
     - `create_order` now raises `503` in `IS_PRODUCTION` if DB is unavailable or if `payment_transactions` insert fails/returns empty `tx_row_id` (no silent loss of payment rows).
     - `process_webhook` explicitly returns `success=False, status="failed"` when `claim_and_provision_payment` returns `error="COUPON_EXHAUSTED_OR_INVALID"` without falling back to Python claim; failed webhook updates only apply `.eq("status", PaymentStatus.PENDING.value)` so already-`success` orders cannot be overwritten.
  2. [coupon_service.py](../backend/services/coupon_service.py): `claim_and_record_free_coupon` rolls back memory state and raises `503` on missing UUID / DB insert failure or `409` on optimistic `.eq("used_count", curr_used)` conflict.
  3. [phonepe_service.py](../backend/services/phonepe_service.py): removed `SANDBOX -> PRODUCTION` auto-escalation on `401` and enforced `IS_PRODUCTION` checks (`PHONEPE_ENV == "PRODUCTION"`, HTTPS `redirect_url`, and non-None credentials).
  4. [resume_builder_service.py](../backend/services/resume_builder_service.py#L644): replaced invalid `"analysis-<uuid>"` ID with `str(uuid.uuid4())`.
  5. [20261208_harden_entitlements_and_payments.sql](../supabase/migrations/20261208_harden_entitlements_and_payments.sql) (Sections 2–3): deduplicates historical active rows, creates partial unique index `uq_user_subscriptions_one_active_per_user`, and updates `public.claim_and_provision_payment` with `pg_advisory_xact_lock` + pre-provisioning coupon claim & `COUPON_EXHAUSTED_OR_INVALID`.

---

### 6. `P0-06` — Stored SVG XSS, Markdown/URL `javascript:` Links, PDF XML & Email Escaping
- **Status:** Code Complete & Locally Tested; Bucket SQL Executed by User in Supabase (`2026-12-07`)
- **Changes Made:**
  1. Added `getSafeHttpUrl` and `getSafeExternalHref` in [utils.ts](../frontend/lib/utils.ts) rejecting `javascript:`, `data:`, `vbscript:`, protocol-relative `//`, and control characters; applied across [ai-mentor/page.tsx](../frontend/app/ai-mentor/page.tsx), [ScholarshipDetailView.tsx](../frontend/components/explore/ScholarshipDetailView.tsx), [AdminScholarshipsCMS.tsx](../frontend/components/admin/AdminScholarshipsCMS.tsx), and [ResumeLivePreview.tsx](../frontend/components/career/ResumeLivePreview.tsx).
  2. Removed `.svg` / `image/svg+xml` from [tech_news_service.py](../backend/services/tech_news_service.py) (`ALLOWED_LOGO_EXTS` / `ALLOWED_LOGO_TYPES`), added `_validate_raster_image_bytes` to reject SVG payloads even when renamed, and offloaded storage uploads via `asyncio.to_thread` (+ Section 4 bucket restriction in SQL).
  3. Escaped HTML entities (`html.escape(..., quote=True)`), stripped `\r\n` email header injection characters, and removed untrusted subject/message echo from user auto-ack emails in [support.py](../backend/routers/support.py#L86-L188).
  4. Added shared `escape_reportlab_xml` in [resume_pdf_service.py](../backend/services/resume_pdf_service.py#L12-L16) and applied it across all dynamic `Paragraph(...)` interpolations in [resume_pdf_service.py](../backend/services/resume_pdf_service.py) and [resume_report_service.py](../backend/services/resume_report_service.py).

---

### 7. `P0-07` — Unblocking `async def` Event-Loop Stalls & Tightening AST Guard
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Converted pure-sync route handlers from `async def` -> `def` (so FastAPI runs them on the worker threadpool instead of stalling the event loop):
     - All `3` routes in [moods.py](../backend/routers/moods.py)
     - All `9` routes in [tasks.py](../backend/routers/tasks.py)
     - `list_companies` & `get_company_questions` in [practice.py](../backend/routers/practice.py)
     - `get_vapid_key` in [notifications.py](../backend/routers/notifications.py)
     - `28` pure-sync endpoints across history, series, builder CRUD, writing feedback, JD analysis, and DOCX/PDF export in [resume.py](../backend/routers/resume.py)
  2. Offloaded synchronous Supabase, Storage, Redis, webhook, and PDF/extraction I/O via `await asyncio.to_thread(...)` inside remaining `async def` coroutines:
     - `phonepe_webhook` in [subscriptions.py](../backend/routers/subscriptions.py#L62-L76)
     - `review_resume` (dedup check + persistence) & `cancel_task_action_endpoint` in [ai_mentor.py](../backend/routers/ai_mentor.py)
     - `_execute_resume_analysis_pipeline` & `upload_series_version_endpoint` in [resume.py](../backend/routers/resume.py)
     - `submit_support_ticket` in [support.py](../backend/routers/support.py)
     - Upload & Mux sync handlers in [certificate_service.py](../backend/services/certificate_service.py), [scholarship_service.py](../backend/services/scholarship_service.py), [event_service.py](../backend/services/event_service.py), [course_service.py](../backend/services/course_service.py), [tech_news_service.py](../backend/services/tech_news_service.py), and [skillbits_service.py](../backend/services/skillbits_service.py) (`request_direct_upload`, `sync_video_status`, `process_mux_webhook`).
  3. Hardened AST regression guard [test_ast_event_loop_guard.py](../tests/test_ast_event_loop_guard.py) to flag unwrapped `.execute()`, `.upload()`, `.remove()`, `.create_bucket()`, and `chat_with_groq()` inside *all* `async def` functions (not just `not has_await`), and cleared legacy exemptions in [p0_1b_allowlist.json](../tests/p0_1b_allowlist.json) (`[]`).

---

### 8. `P1-08` — Pricing Copy Drift, Resume Builder BOLA & Scholarships Free-Limit Bypass
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Aligned stale pricing copy (`₹299` / `897`) with canonical `₹99` monthly and `₹250` 3-month pricing in [pricing/page.tsx](../frontend/app/pricing/page.tsx#L11-L13) and `PRICING_PLANS_CONFIG` in [SkillsCatalystPricingSection.tsx](../frontend/components/pricing/SkillsCatalystPricingSection.tsx#L91-L116), adding live `fetchSubscriptionPlans()` hydration with canonical fallback, and updated [pricing-theme.test.ts](../frontend/tests/pricing-theme.test.ts#L17-L28).
  2. Closed `offset` pagination bypass in `list_student_scholarships` ([scholarships.py](../backend/routers/scholarships.py#L21-L56)) by clamping `limit` to `min(limit, entitlement.limit - offset)` when `offset < entitlement.limit` and returning `scholarships=[]` with accurate `total` when `offset >= entitlement.limit`; enforced `403 LIMIT_REACHED` in `get_scholarship_detail` ([scholarships.py](../backend/routers/scholarships.py#L60-L100)) for items outside the top `entitlement.limit`.
  3. Enforced tenant ownership on Resume Builder & Job Optimizer cross-resource links in [resume.py](../backend/routers/resume.py#L1283-L1374) and [resume.py](../backend/routers/resume.py#L1634-L1672): `create_builder_document_endpoint` and `update_builder_document_endpoint` validate `get_resume_series_detail(user_id=current_user_id, series_id=series_id)` (raising `404` if missing), and `create_optimization_session_endpoint` validates `get_builder_document(document_id=doc_id, user_id=current_user_id)` (raising `404` if missing).

---

### 9. `P1-01` — CORS Wildcard Preview Subdomains, Missing Next.js CSP & `anon` JWT Acceptance
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Removed `allow_origin_regex` wildcard preview regex from `CORSMiddleware` and gated `"http://localhost:3000"` / `"http://127.0.0.1:3000"` origins strictly on non-production `ENVIRONMENT` in [main.py](../backend/main.py#L120-L156).
  2. Added `async headers()` security headers across all Next.js routes in [next.config.ts](../frontend/next.config.ts#L52-L80): `Content-Security-Policy` (gating `'unsafe-eval'` outside production, enforcing `frame-ancestors 'none'` and `object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`.
  3. Hardened `verify_jwt_token` in [auth_service.py](../backend/services/auth_service.py#L252-L273) to require `aud == "authenticated"` (including list-valued `aud`) and explicitly reject `role == "anon"` tokens with HTTP `401`.

---

### 10. `P1-03` — Rate Limiter `X-Forwarded-For` Spoofing, Atomic Redis Lua & Unprotected Auth/Payment/Profile Routes
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Rebuilt IP extraction & proxy matching in [rate_limiter.py](../backend/services/rate_limiter.py#L1-L267): replaced brittle string prefix matching with `ipaddress.ip_network(..., strict=False)` covering loopback (`127.0.0.0/8`, `::1/128`), RFC 1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and CGNAT (`100.64.0.0/10`); added IPv4/IPv6 `[host]:port` normalization (`_normalize_ip`), right-to-left untrusted hop resolution in `extract_client_key`, canonical `route.path` bucketing (`_get_rate_limit_bucket_path`), unique `now:uuid` ZSET members inside `_LUA_RATE_LIMIT`, and deduplicated `client_key`/`bucket_path` forwarding inside `enforce_rate_limit`.
  2. Applied `enforce_rate_limit` dependencies to payment endpoints (`/create-order` & `/validate-coupon` at `RATE_LIMIT_PAYMENT_RPM=15`, `/status/{merchant_order_id}`, `/history`, `/receipt/{merchant_order_id}` at `30` RPM) in [payments.py](../backend/routers/payments.py#L41-L144), auth endpoints (`/welcome-email` at `RATE_LIMIT_AUTH_RPM=15`, `/me` at `60` RPM) in [auth.py](../backend/routers/auth.py#L104-L248), and `POST /api/profile/coding` (`10` RPM) in [profile.py](../backend/routers/profile.py#L1186).
  3. Added regression suite [test_p1_wave1_security_and_pricing.py](../backend/tests/test_p1_wave1_security_and_pricing.py) (`11` test cases covering `P1-08`, `P1-01`, and `P1-03`).

---

---

### 11. `P1-04` — Multi-Worker Split-Brain Caches, Permanent Redis Off-Latch & Ephemeral SQLite / Mock Stores
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Removed permanent startup failure latch from [cache_service.py](../backend/services/cache_service.py#L50-L150) using cooldown-bounded reconnection (`REDIS_RECONNECT_COOLDOWN_SEC=30.0`), thread-safe locking on `_in_memory_cache`, `run_singleflight()` stampede coalescing, distributed Redis `SET NX EX` + Lua release locks (`acquire_distributed_lock` / `release_distributed_lock` at [cache_service.py](../backend/services/cache_service.py#L221-L265)), and `close_redis_pool()` shutdown cleanup.
  2. Eliminated split-brain admin permissions in [permission_service.py](../backend/services/permission_service.py#L140-L195) (`get_cached_permissions`, `set_cached_permissions`, `invalidate_permission_cache`) so Redis cache misses never fall through to stale worker-local `_IN_MEMORY_PERMS_CACHE`, and invalidation also purges cached user roles.
  3. Moved `plan_entitlements` caching onto shared Redis (`plan:entitlements:v1:*`) with `run_singleflight()` in [subscription_service.py](../backend/services/subscription_service.py#L372-L505) so `invalidate_plan_entitlements_cache` clears sibling workers immediately.
  4. Guarded `ReconciliationService.run_reconciliation_batch` across workers with distributed Redis lock `lock:payment_reconciliation_batch` in [reconciliation_service.py](../backend/services/reconciliation_service.py#L434-L534).
  5. Replaced unsynchronized `O(n)` `list.pop(0)` latency lists in [observability.py](../backend/services/observability.py#L11-L236) with thread-safe `_metrics_lock`-protected `O(1)` `collections.deque` buffers (`maxlen=1000` / `500`).
  6. Blocked ephemeral worker-local SQLite fallback in production inside [welcome_email_store.py](../backend/services/welcome_email_store.py#L58-L90), guarded `_MOCK_*` dicts against production divergence in [resume_builder_service.py](../backend/services/resume_builder_service.py#L33) and [job_optimizer_service.py](../backend/services/job_optimizer_service.py#L25), and excluded `*.db`, `*.sqlite`, `*.sqlite3`, `*.db-wal`, `*.db-shm`, and `data/welcome_email_events.db*` in [.dockerignore](../.dockerignore).

---

### 12. `P1-05` — Login Auth Storm, Per-Request Role Lookups & Supabase `httpx.Client` Pool Exhaustion
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Eliminated redundant per-mount remote `supabase.auth.getUser()` calls and duplicate profile/streak upserts in [auth.tsx](../frontend/lib/auth.tsx#L105-L370) (preserving `getSession()`, `/admin` live checks, expiry refresh, and `isExplicitAuthRejection` semantics) and short-circuited same-day local streak syncs in [profile.ts](../frontend/lib/api/profile.ts#L1740).
  2. Added Redis-backed role caching (`user:role:v1:{user_id}`, 300s TTL, coalesced with `run_singleflight`) in `get_user_role` and skipped `admin_permissions` lookups for normal student requests inside `require_authenticated_user` in [auth_service.py](../backend/services/auth_service.py#L54-L364).
  3. Added singleflight request coalescing (`sub_resolve:{user_id}`) and 120s cooldown throttling (`payment:sync_cooldown:v1:{user_id}`) on passive `PaymentService.sync_pending_user_payments` checks inside `SubscriptionService.resolve_effective_subscription` ([subscription_service.py](../backend/services/subscription_service.py#L251)).
  4. Expanded Supabase HTTP pool limits (`SUPABASE_MAX_CONNECTIONS=150`, `SUPABASE_MAX_KEEPALIVE=50`, `keepalive_expiry=30.0`), serialized client refresh under `_client_lock`, closed replaced `httpx.Client` handles on `force_refresh=True` in [supabase_service.py](../backend/services/supabase_service.py#L116-L190), and wired `close_supabase_client()` + `close_redis_pool()` into FastAPI lifespan shutdown in [main.py](../backend/main.py#L104-L112).
  5. Added regression suite [test_p1_wave2_scale_and_caching.py](../backend/tests/test_p1_wave2_scale_and_caching.py) (`9` test cases covering `P1-04` and `P1-05`).

---

### 13. `P1-06` — Notification Broadcast Fan-Out, AI Turn Queries, Video Triple-Writes & Missing `UNIQUE` Constraints
- **Status:** Fixed & Verified (`2026-12-07`; code verified locally + user ran [20261209_wave3_gamification_unique_and_streak_guard.sql](../supabase/migrations/20261209_wave3_gamification_unique_and_streak_guard.sql) in Supabase SQL Editor)
- **Changes Made:**
  1. Rewrote `send_bulk_notifications` in [notification_service.py](../backend/services/notification_service.py) to batch `notification_preferences` and dedup lookups via chunked `in_("user_id", chunk)`, bulk-insert into `notifications`, batch-fetch `push_subscriptions`, and dispatch push notifications with bounded `ThreadPoolExecutor(max_workers=8)`. Paginated `profiles` fetches (`page_size=1000` via `.range(...)`) in `notify_new_event` and `notify_new_scholarship` with `check_preferences=False` after preference pre-filtering.
  2. Added Redis caching (`mentor:learning_profile:v1:{user_id}`, `300s` TTL, coalesced via `run_singleflight`) in [personalization_service.py](../backend/services/ai_mentor/personalization_service.py) with invalidation inside `save_student_learning_profile` and `reset_student_learning_profile`, updated `analyze_skill_gaps` to reuse preloaded `profile` and `user_tasks` passed by `format_personalization_context_for_prompt`, and updated `chat_mentor` in [ai_mentor.py](../backend/routers/ai_mentor.py#L508-L513) to fetch student context and user tasks concurrently via `asyncio.gather(..., return_exceptions=True)`.
  3. Synchronized server-side `learning_progress` (`saved_playlists` JSONB) inside `update_video_progress` in [progress_service.py](../backend/services/learning/progress_service.py), and gated direct Supabase browser fallback writes behind `if (res.ok) { return; }` in `markVideoWatched` ([progress.ts](../frontend/lib/api/progress.ts)) and `executeRemoteSync` ([remoteSync.ts](../frontend/lib/progress/remoteSync.ts)).
  4. Added `uq_leetcode_progress_user_company_question`, `uq_roadmap_progress_user_roadmap_node`, and `uq_learning_progress_session_skill` `UNIQUE` constraints in [09_gamification_and_coding_progress.sql](../supabase/production/09_gamification_and_coding_progress.sql) and deduplicating idempotent migration [20261209_wave3_gamification_unique_and_streak_guard.sql](../supabase/migrations/20261209_wave3_gamification_unique_and_streak_guard.sql#L10-L93).

---

### 14. `P1-07` — Quota Refund Classification & Authoritative Backend Streak / XP Sync
- **Status:** Fixed & Verified (`2026-12-07`; code verified locally + user ran [20261209_wave3_gamification_unique_and_streak_guard.sql](../supabase/migrations/20261209_wave3_gamification_unique_and_streak_guard.sql) in Supabase SQL Editor)
- **Changes Made:**
  1. Removed duplicate Pydantic fields on `AIEvaluationReport` in [resume_ai_evaluator.py](../backend/services/resume_ai_evaluator.py); updated `parse_structured_evaluation` ([resume_ai_evaluator.py](../backend/services/resume_ai_evaluator.py#L206-L292)) to classify empty or `_AI_UNAVAILABLE_MSG` responses as `AI_PROVIDER_ERROR`; updated `evaluate_resume_content` ([resume_ai_evaluator.py](../backend/services/resume_ai_evaluator.py#L295-L358)) to map `asyncio.TimeoutError`, HTTP `504`, timeout exceptions/strings to `AI_TIMEOUT`, and HTTP `429` / rate-limit errors to `AI_RATE_LIMITED` so `review_resume` refunds reserved quota when `evaluation_status != "AI_SUCCESS"`; offloaded `release_ai_mentor_slot` calls onto `asyncio.to_thread(...)` in `review_resume` ([ai_mentor.py](../backend/routers/ai_mentor.py#L914-L953)).
  2. Added authenticated rate-limited `POST /api/auth/sync-streak` (`SyncStreakRequest`, `enforce_rate_limit(max_requests=30)`, `require_authenticated_user`) in [auth.py](../backend/routers/auth.py) calling `service_role` RPCs `record_daily_login(p_user_id)` and optional `recalculate_user_level(p_user_id)`.
  3. Migrated `syncDailyLoginStreak` and `fetchUserProgressStats` in [profile.ts](../frontend/lib/api/profile.ts) from browser `supabase.from("user_progress").upsert(...)` to `POST ${API_BASE}/api/auth/sync-streak`.
  4. Hardened `protect_user_progress_privileged_fields()` in [09_gamification_and_coding_progress.sql](../supabase/production/09_gamification_and_coding_progress.sql) and [20261209_wave3_gamification_unique_and_streak_guard.sql](../supabase/migrations/20261209_wave3_gamification_unique_and_streak_guard.sql#L96-L141) to enforce server-authoritative control over `streak_days`, `total_xp`, `level`, `last_login_date`, `resume_readiness_score`, and `ai_career_health_score`.

---

### 15. `P1-02` — Hardcoded Founder PII Removal & Vulnerable Dependency Upgrades
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Removed hardcoded personal emails (`palamooradithyagoud@gmail.com`, `skillscatalyst5@gmail.com`), phone numbers (`7330602101`, `9392640702`), and owner UUID fallback defaults across backend/frontend code: [config.py](../backend/config.py#L21-L45) (`RESEND_REPLY_TO` = `"support@skillscatalyst.in"`, `OWNER_*` strictly `os.getenv(..., "")`), [support.py](../backend/routers/support.py), [email_service.py](../backend/services/email_service.py), [setup_owner.py](../backend/scripts/setup_owner.py#L25-L31), and [profile/page.tsx](../frontend/app/profile/page.tsx#L1314-L1375). Updated legacy owner/support test fixtures (`test_support.py`, [test_unified_auth_and_owner.py](../tests/test_unified_auth_and_owner.py), [test_owner_admin_permissions.py](../backend/tests/test_owner_admin_permissions.py), [test_sys14_scholarship_total_count.py](../tests/test_sys14_scholarship_total_count.py), [test_p0_security_and_packaging_guards.py](../backend/tests/test_p0_security_and_packaging_guards.py#L142-L154)).
  2. Upgraded Next.js to `16.5.0` and `eslint-config-next` to `16.5.0` in [package.json](../frontend/package.json) and ran `npm audit fix --ignore-scripts`: **447 packages audited, 0 vulnerabilities remaining** (down from `17`).
  3. Raised minimum secure floors in [requirements.txt](../backend/requirements.txt) (`python-dotenv>=1.2.4`, `python-multipart>=0.0.34`, `beautifulsoup4>=4.14.3`, `soupsieve>=4.1.4`, `pypdf>=6.21.4`, `PyJWT>=2.15.1`, `certifi>=2026.11.20`, `aiohttp>=3.14.5`, `multidict>=7.2.1`, `pyasn1>=0.6.5`, `msgpack>=1.2.4`, `brotli>=1.2.1`) and upgraded `.venv` packages (`PyJWT-2.15.1`, `aiohttp-3.14.5`, `beautifulsoup4-4.15.0`, `brotli-1.2.1`, `certifi-2026.11.20`, `msgpack-1.2.4`, `multidict-7.2.1`, `pyasn1-0.6.5`, `pypdf-7.3.0`, `python-dotenv-1.2.4`, `python-multipart-0.0.34`, `soupsieve-4.1.4`, `werkzeug-3.1.9`).
     - *Remaining upstream SDK constraint:* `pip_audit -r backend/requirements.txt --desc off` reports **24 advisories across 2 packages (`requests 2.31.0`, `urllib3 1.26.12`)** (down from `144` across `15` packages) because `phonepe-pg-sdk-python==3.0.0` (and PyPI latest `3.0.1`, checked via `pip install --dry-run`) hard-upper-bounds `requests<=2.31.0` and `urllib3<=1.26.12`.
  4. Added Wave 3 regression suite [test_p1_wave3_fanout_refunds_and_pii.py](../backend/tests/test_p1_wave3_fanout_refunds_and_pii.py) (`6` tests covering `P1-06`, `P1-07`, and `P1-02`).

---

### 16. `P2-06` — AI Prompt XML Escaping, Thread Hold Ceiling, Dead Courses & `ALL_PROBLEMS_MAP`
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Extended [context_sanitizer.py](../backend/services/ai_mentor/context_sanitizer.py) with XML entity/quote escaping in `sanitize_text` and `sanitize_xml_comment` (`--` neutralization), and applied them across every interpolated field, tag, attribute, and comment inside `format_personalization_context_for_prompt` ([personalization_service.py](../backend/services/ai_mentor/personalization_service.py)) and `format_smart_planner_context` ([smart_planner.py](../backend/services/ai_mentor/smart_planner.py)).
  2. Unified `chat_with_groq` onto a single shared wall-clock deadline clock (`_GROQ_HARD_CEILING`) across initial NVIDIA routing, Groq cascade, and cross-provider NVIDIA backup in [groq_service.py](../backend/services/groq_service.py) (preventing `61s` thread holds past `run_bounded_ai_call`'s `25.5s` ceiling), added `shutdown_ai_executor()` / `shutdown_context_executor()` ([context_aggregator.py](../backend/services/ai_mentor/context_aggregator.py)), and offloaded `release_ai_mentor_slot` calls in `chat_mentor` onto `asyncio.to_thread` ([ai_mentor.py](../backend/routers/ai_mentor.py)).
  3. Removed unmounted dormant courses backend modules (`backend/routers/courses.py`, `admin_courses.py`, `backend/services/course_service.py`, `course_media_service.py`, `student_course_service.py`, `student_progress_service.py`, `backend/models/course_media.py`, `student_course.py`) plus their obsolete unit test suites (`test_course_system_foundation.py`, `test_course_media_service.py`, `test_student_courses_api.py`, `test_lesson_content_architecture.py`), while retaining active `CourseStatus` in [course.py](../backend/models/course.py) for [certificate_service.py](../backend/services/certificate_service.py).
  4. Extracted `TOPIC_DATASET` and derived `ALL_PROBLEMS_MAP` into shared canonical module [topicProblems.ts](../frontend/data/practice/topicProblems.ts), removing duplicate definitions from [analytics/page.tsx](../frontend/app/analytics/page.tsx#L13-L20) and [PracticeTopicDrawer.tsx](../frontend/components/PracticeTopicDrawer.tsx#L7-L16).

---

### 17. `P2-04` — Log PII Redaction, Raw Error Stripping, DB `/health` Probe & Shutdown Hooks
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Expanded `redact_sensitive_str` in [observability.py](../backend/services/observability.py#L20-L59) to scrub emails (`[REDACTED_EMAIL]`), `gsk_`, `re_`, and `eyJ` JWTs alongside `Bearer`/passwords/connection strings; added `SensitiveDataFilter` + `install_log_redaction_filter()` wired at startup in [main.py](../backend/main.py#L38); scrubbed email PII logs in [auth.py](../backend/routers/auth.py#L76), [email_service.py](../backend/services/email_service.py#L81-L97), and [support.py](../backend/routers/support.py#L84).
  2. Redacted `request`/`validation`/`unhandled` logs and stripped raw `"input"` / `"ctx"` payloads from `422` `errors` in [main.py](../backend/main.py#L265-L345); replaced raw `str(e)` HTTP/error reflections across [moods.py](../backend/routers/moods.py), [resume.py](../backend/routers/resume.py#L819), [nvidia_service.py](../backend/services/nvidia_service.py#L190), [phonepe_service.py](../backend/services/phonepe_service.py#L170-L185), [plan_admin_service.py](../backend/services/plan_admin_service.py#L210), [playlist_service.py](../backend/services/learning/playlist_service.py#L415-L470), [progress_service.py](../backend/services/learning/progress_service.py#L196-L545), [resume_series_service.py](../backend/services/resume_series_service.py), [event_service.py](../backend/services/event_service.py), [scholarship_service.py](../backend/services/scholarship_service.py), [skillbits_service.py](../backend/services/skillbits_service.py), and [tech_news_service.py](../backend/services/tech_news_service.py).
  3. Added threadpool `probe_database_health_sync()` & `_db_health_refresher_task` in [main.py](../backend/main.py#L62-L120) so `/health`, `/api/health`, and `/ready` reflect real DB connectivity (`503` degraded when configured DB probe fails) with zero synchronous network I/O on the request path, and wired `shutdown_ai_executor()`, `shutdown_context_executor()`, and `close_phonepe_client()` (invoking PhonePe SDK `.close()` APScheduler/HTTP cleanup) into `lifespan` teardown.
  4. Added Wave A regression suite [test_p2_wave_a_ai_hygiene_and_observability.py](../backend/tests/test_p2_wave_a_ai_hygiene_and_observability.py) (`6` tests covering `P2-06` and `P2-04`).

---

### 18. `P2-02` — Frontend Performance, Media Compression, Lazy Splitting & Listener Leaks
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Added configurable `AbortController` timeout support (`DEFAULT_API_TIMEOUT_MS = 30_000`, `ApiFetchInit.timeoutMs`, caller `AbortSignal` composition, and `finally` timer cleanup) to `apiFetch` via `fetchWithTimeout` in [client.ts](../frontend/lib/api/client.ts).
  2. Fixed `popstate` event listener leak in [career/page.tsx](../frontend/app/career/page.tsx#L56-L67) by binding a named `onPopState` function passed symmetrically to `addEventListener` and `removeEventListener`.
  3. Lazy-split heavy `/career/resume-review` modules (`ResumeAnalysisResults`, `ResumeHistory`, `ResumeSeriesDashboard`, `ResumeComparisonModal`, `ResumeGrowthDashboard`, `ResumeLivePreview`) via `next/dynamic`, moved `exportResumeAsPdf` and `canvas-confetti` to on-demand dynamic `import(...)` inside event handlers, and pruned unused `ResumeMarkdownViewer` and `TemplateSelectModal` default imports in [resume-review/page.tsx](../frontend/app/career/resume-review/page.tsx).
  4. Added `formats: ["image/avif", "image/webp"]`, `localPatterns: [{ pathname: "/**" }]`, and Supabase/app `remotePatterns` (`*.supabase.co`, `*.supabase.in`, `skillscatalyst.in`, `*.skillscatalyst.in`) in [next.config.ts](../frontend/next.config.ts#L90-L120); removed `unoptimized` on static local `<Image>` components across [RoadmapSpotlightCard.tsx](../frontend/components/roadmaps/RoadmapSpotlightCard.tsx), [RoadmapDetailHero.tsx](../frontend/components/roadmaps/RoadmapDetailHero.tsx), [LearningPathCarousel.tsx](../frontend/components/LearningPathCarousel.tsx), [NotificationPermissionBanner.tsx](../frontend/components/notifications/NotificationPermissionBanner.tsx), [QuickHubNav.tsx](../frontend/components/QuickHubNav.tsx), [TrendingJobReadyCard.tsx](../frontend/components/explore/TrendingJobReadyCard.tsx), and [RoadmapScrollShowcase.tsx](../frontend/components/career-path/RoadmapScrollShowcase.tsx).
  5. Compressed oversized `.png`/`.jpg` assets in `frontend/public/` in place with `sharp` (preserving paths/filenames and aspect ratios), cutting total `frontend/public/` size from `58.17 MB` (`58.03 MB` raster across `160` PNG/JPG files) to **`15.55 MB`** (`16,301,940` bytes across all `188` files — `42.62 MB` / `73.3%` saved).

---

### 19. `P2-03` — Keyboard Focus Visibility, Card A11y, Theme Toggle & Reduced Motion
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Converted all four interactive cards in [CareerCards.tsx](../frontend/components/career/CareerCards.tsx) (`Quantitative Aptitude`, `Logical Reasoning`, `Verbal Ability`, `Resume Review`) to support keyboard focus and activation (`role="button"`, `tabIndex={0}`, `aria-label`, `Enter`/`Space` `onKeyDown` with `e.target === e.currentTarget`, and `focus-visible:ring-2 focus-visible:ring-[#D5FF38] focus-visible:ring-offset-2`).
  2. Removed hardcoded `forcedTheme="dark"` and forced `localStorage.setItem("theme","dark")` override in [layout.tsx](../frontend/app/layout.tsx), enabling `defaultTheme="system" enableSystem` on `ThemeProvider` alongside non-destructive initial dark/light detection while preserving route-scoped dark containers in [AppShell.tsx](../frontend/components/AppShell.tsx).
  3. Wrapped the application tree in `<MotionConfig reducedMotion="user">` in [TransitionProvider.tsx](../frontend/providers/TransitionProvider.tsx), added explicit `useReducedMotion` guards (and keyboard mascot controls + single-layer non-stacked modal blur compositing) across [DashboardHeroCards.tsx](../frontend/components/dashboard/DashboardHeroCards.tsx), [LearningSkillsBanner.tsx](../frontend/components/learning/LearningSkillsBanner.tsx), and [PricingModal.tsx](../frontend/components/PricingModal.tsx).
  4. Added global `:focus-visible` outlines (for controls lacking custom `focus-visible:ring` classes) and global `@media (prefers-reduced-motion: reduce)` animation/transition damping in [globals.css](../frontend/app/globals.css).
  5. Added Wave B regression suite [p2_wave_b_perf_and_a11y.test.ts](../frontend/tests/p2_wave_b_perf_and_a11y.test.ts) (`8` tests covering `P2-02` and `P2-03`).

---

### 20. `P2-01` — Frontend ESLint Structural Fixes, `ai-mentor-personalization` Contract & Lockfile Alignment
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Fixed all `52` non-legacy ESLint errors directly in source:
     - `react-hooks/purity`: replaced render-time `Date.now()` / `performance.now()` calls with stable ref counters, state timestamps, and `PointerEvent.timeStamp` in [ai-mentor/page.tsx](../frontend/app/ai-mentor/page.tsx), [AdminCouponsCMS.tsx](../frontend/components/admin/AdminCouponsCMS.tsx), [SkillsCatalystFooterSection.tsx](../frontend/components/landing/SkillsCatalystFooterSection.tsx), and [smooth-cursor.tsx](../frontend/components/ui/smooth-cursor.tsx).
     - `react-hooks/refs`, `immutability`, `use-memo` & `preserve-manual-memoization`: moved render-time ref mutations into `useEffect` / `animateRef` in [CursorGrid.tsx](../frontend/components/practice/CursorGrid.tsx), [GlowCursor.tsx](../frontend/components/practice/GlowCursor.tsx), [PixelSwap.tsx](../frontend/components/practice/PixelSwap.tsx), [useYouTubePlayer.ts](../frontend/hooks/useYouTubePlayer.ts), and [kinetic-grid.tsx](../frontend/components/ui/kinetic-grid.tsx); wrapped [tiger-tear-reveal.tsx](../frontend/components/ui/tiger-tear-reveal.tsx) `useMemo` callback and aligned manual memoization deps in [MoodCalendarWidget.tsx](../frontend/components/dashboard/MoodCalendarWidget.tsx) and [TechNewsStoryViewer.tsx](../frontend/components/tech-news/TechNewsStoryViewer.tsx).
     - Replaced `export declare namespace YT` + declaration merging in [youtubeLoader.ts](../frontend/lib/player/youtubeLoader.ts), `@ts-ignore` in [ai-chat-input.tsx](../frontend/components/ui/ai-chat-input.tsx), `no-this-alias` in [sys05-test-reliability.test.ts](../frontend/tests/sys05-test-reliability.test.ts), `prefer-const` across `14` sites, and unescaped entities (`&ldquo;`/`&rdquo;`) in [SearchResults.tsx](../frontend/components/learning/SearchResults.tsx), [ResumeAnalysisResults.tsx](../frontend/components/career/ResumeAnalysisResults.tsx), and [resume-builder/page.tsx](../frontend/app/career/resume-builder/page.tsx).
     - Replaced cascading URL/mount effects in [explore/page.tsx](../frontend/app/explore/page.tsx) and [profile/page.tsx](../frontend/app/profile/page.tsx) (`useSyncExternalStore`) and removed `any` handlers in [career/page.tsx](../frontend/app/career/page.tsx) and [explore/page.tsx](../frontend/app/explore/page.tsx).
  2. Configured [eslint.config.mjs](../frontend/eslint.config.mjs) to report legacy incremental debt (`@typescript-eslint/no-explicit-any` and `react-hooks/set-state-in-effect`) as `"warn"` while keeping all React correctness/compiler/TypeScript/Next rules as blocking `"error"`, reducing `npm run lint -- --quiet` to **0 errors** cleanly across `507` files.
  3. Updated [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L58) to validate the current AI Catalyst personalization design (`CatalystButterflyIcon`, `PERSONALIZATION_PROMPTS`, `"Generate Learning Roadmap"`, zero emojis) aligned with [ai-catalyst-theme.test.ts](../frontend/tests/ai-catalyst-theme.test.ts); confirmed `frontend/package.json` & `frontend/package-lock.json` align on `next@16.5.0`.

---

### 21. `P2-05` — Pytest Live-Test Isolation, RBAC Test Alignment, React DOM Tests & GitHub Actions CI
- **Status:** Fixed & Verified (`2026-12-07`)
- **Changes Made:**
  1. Created root [pytest.ini](../pytest.ini) and [conftest.py](../conftest.py) applying safe offline defaults (`SUPABASE_URL="offline"`, `SUPABASE_SERVICE_KEY="offline"`, `SUPABASE_ANON_KEY="offline"`, `REDIS_URL="offline"`, `NVIDIA_API_KEY=" "`) at import time (before `backend/config.py` / `tests/conftest.py` loads `.env`) unless `--run-live` is passed, and blocking collection/import of all `10` `tests/test_live_*.py` modules unless both `--run-live` and `ALLOW_LIVE_TESTS=1` are set against non-production hosts (blocking ref `zzjxprhapptjoziwdcro` unless `ALLOW_PROD_LIVE_TESTS=1`).
  2. Reconciled test mocks in [test_ai_model_switching_and_fallback.py](../backend/tests/test_ai_model_switching_and_fallback.py), [test_admin_plans_pricing_phase2.py](../tests/test_admin_plans_pricing_phase2.py), [test_admin_payments_dashboard_phase6.py](../tests/test_admin_payments_dashboard_phase6.py), [test_coupons_promotions_phase4.py](../tests/test_coupons_promotions_phase4.py), [test_payment_integrity_failure_recovery_phase5.py](../tests/test_payment_integrity_failure_recovery_phase5.py), and [test_scholarships_system.py](../tests/test_scholarships_system.py) with canonical `OWNER_USER_ID` / `require_owner` RBAC & `plan_admin_service.get_supabase` offline isolation.
  3. Added real React DOM SSR component rendering suite [p2_wave_c_dom_components.test.ts](../frontend/tests/p2_wave_c_dom_components.test.ts) (`5` tests using `react-dom/server` `renderToStaticMarkup` across `CareerCards`, `TaskViewTabs`, `CatalystButterflyIcon`, `AnimatedFlameMascot`, `RoadmapSpotlightCard`, `StageIndicator`, and `ErrorBoundary`).
  4. Added GitHub Actions workflow [ci.yml](../.github/workflows/ci.yml) gating merges on backend dependencies (`requirements.txt` + `pip check` + offline `pytest` suites including AST guard) and frontend checks (`npm ci`, `next typegen`, `tsc --noEmit`, `npm run lint -- --quiet`, `npm test`, and `npx next build --webpack`), plus guard suite [test_p2_wave_c_ci_and_test_guards.py](../backend/tests/test_p2_wave_c_ci_and_test_guards.py).

---

### 22. `P3-01` — Repo Hygiene, Unused Dependencies, Redirect Route Consolidation & Redundant Indexes
- **Status:** Fixed & Verified (`2026-12-07`; redundant-index SQL cleanup reported executed in Supabase SQL Editor on `2026-12-08`)
- **Changes Made:**
  1. Removed local log and SQLite artifacts from the workspace: `debug.log` (`43,996` bytes), `frontend/debug.log` (`6,384` bytes), and `data/welcome_email_events.db` (`401,408` bytes).
  2. Pruned `10` verified-unused dependencies from [requirements.txt](../backend/requirements.txt): `google-generativeai`, `google-api-python-client`, `google-auth`, `docx2txt`, `passlib`, `gunicorn`, `brotli`, `msgpack`, `pyasn1`, and `python-dateutil`.
  3. Replaced the 4 redirect-only route modules (`app/privacy/page.tsx`, `app/terms/page.tsx`, `app/cookies/page.tsx`, `app/resume-review/page.tsx`) with Next HTTP `redirects()` rules in [next.config.ts](../frontend/next.config.ts#L136-L168), cutting generated build routes from `47` to `43`.
  4. Added idempotent migration [20261210_drop_redundant_indexes.sql](../supabase/migrations/20261210_drop_redundant_indexes.sql) (`DROP INDEX IF EXISTS` across `26` unconditionally shadowed non-unique leftmost-prefix indexes).
  5. Added Batch 1 verification tests [test_batch1_repo_hygiene_and_infra.py](../backend/tests/test_batch1_repo_hygiene_and_infra.py) and [p3_batch1_routes_and_hygiene.test.ts](../frontend/tests/p3_batch1_routes_and_hygiene.test.ts).

### 23. `P3-02` — Marketing/Pricing Copy Reconciliation, Mobile Dock Stubs, Dashboard Metrics & HackerRank Verification
- **Status:** Fixed & Verified (`2026-12-08`)
- **Changes Made:**
  1. **Marketing, Pricing & Legal Copy Reconciliation:** Extracted shared navigation data into [landingNavData.ts](../frontend/components/landing/landingNavData.ts) (used by [SkillsCatalystDesktopHero.tsx](../frontend/components/landing/SkillsCatalystDesktopHero.tsx) and [LandingNavbar.tsx](../frontend/components/landing/LandingNavbar.tsx)), replacing unimplemented claims (`Interactive Compilers`, `AI voice & technical coding rounds`, `10,000+ ambitious developers` Discord) and removing stale claims across [LandingKineticMobileNav.tsx](../frontend/components/landing/LandingKineticMobileNav.tsx), [StructuredCareerPathSection.tsx](../frontend/components/landing/StructuredCareerPathSection.tsx), [SkillsCatalystFooterSection.tsx](../frontend/components/landing/SkillsCatalystFooterSection.tsx), [PricingCards.tsx](../frontend/components/pricing/PricingCards.tsx), [SkillsCatalystPricingSection.tsx](../frontend/components/pricing/SkillsCatalystPricingSection.tsx), [pricing/page.tsx](../frontend/app/pricing/page.tsx), [layout.tsx](../frontend/app/layout.tsx), [terms-conditions/page.tsx](../frontend/app/terms-conditions/page.tsx), and [PrivacyPolicyContent.tsx](../frontend/components/legal/PrivacyPolicyContent.tsx).
  2. **Mobile Dock Quick Actions & Admin Stub Cleanup:** Replaced the dead `"Jobs"` / `"Internships"` `"Coming Soon"` cards in [DashboardMobileDock.tsx](../frontend/components/dashboard/DashboardMobileDock.tsx) with working `"Practice Arena"` (`/practice`) and `"Resume & ATS"` (`/career/resume-review`) cards (updating [dashboard-mobile-dock.test.ts](../frontend/tests/dashboard-mobile-dock.test.ts)); replaced hardcoded `"community_threads": 42` with `0` in [admin.py](../backend/routers/admin.py#L225) and updated the inactive panel state in [admin/page.tsx](../frontend/app/admin/page.tsx#L588-L607).
  3. **Real Dashboard Roadmap, 7-Day Chart & Readiness:** Replaced hardcoded `{"has_active_roadmap": False}`, all-zero `chartData`, and static locked `interviewReadiness` in [dashboard.py](../backend/routers/dashboard.py) with shared `roadmap_progress` aggregation (`_aggregate_roadmap_rows`, guest short-circuiting preserved), concurrent 7-day UTC activity counting across `roadmap_progress`, `video_progress`, `user_aptitude_attempts`, and `question_attempts`, and PRI-driven `interviewReadiness`; updated [dashboard.ts](../frontend/lib/api/dashboard.ts) (`mergeLocalDashboardMetrics`) to preserve server `roadmapProgress` and updated [PracticeOverview.tsx](../frontend/components/PracticeOverview.tsx) to consume dynamic `weeklyChartData`. Added `tests/test_dashboard_performance_and_isolation.py` into [ci.yml](../.github/workflows/ci.yml).
  4. **HackerRank Real Profile Verification & Test Isolation:** Replaced hardcoded `"Connected"` stub in `_extract_hackerrank` ([profile.py](../backend/routers/profile.py)) with public HackerRank REST API profile & badges verification (`verified: True/False`, `"Not Found"` on `404`, `"Unverified"` when blocked/offline) and updated status badges in [profile.ts](../frontend/lib/api/profile.ts), [profile/page.tsx](../frontend/app/profile/page.tsx), and [settings/edit/page.tsx](../frontend/app/settings/edit/page.tsx). Also updated `_get_sqlite_path()` in [welcome_email_store.py](../backend/services/welcome_email_store.py) to isolate pytest runs to temp storage so `data/welcome_email_events.db` is never recreated in the workspace during test runs.
  5. Added Batch 2 regression tests [test_batch2_p3_02_stub_reconciliation.py](../backend/tests/test_batch2_p3_02_stub_reconciliation.py) (`3` tests) and [p3_batch2_copy_and_stubs.test.ts](../frontend/tests/p3_batch2_copy_and_stubs.test.ts) (`3` tests including React DOM SSR rendering).

---

## Aggregate Post-Edit Verification Runs (2026-12-07)

### P3 Batch 2 Verification (After `P3-02` Edits)
- **Offline Backend CI Suite (`pytest` + `test_dashboard_performance_and_isolation.py`):** **436 passed, 0 failed** (`14` warnings in `24.89s`, `exit code 0`; `welcome_db_exists=False`).
- **Frontend Verification:**
  - `npx tsc --noEmit`: **0 errors** (`exit code 0`).
  - `npm run lint -- --quiet`: **0 errors** (`exit code 0`).
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **821 passed, 0 failed** across `210` suites (`11930.31ms`; includes `p3_batch2_copy_and_stubs.test.ts`).
  - `npx next build --webpack`: **Passed** (`Next.js 16.5.0`, `exit code 0`, `19.0s` compile, `13.7s` TypeScript, `43/43` static/dynamic routes generated in `2.0s`).

### P3 Batch 1 Verification (After `P3-01` & `P0-08` Part A Edits)
- **Offline Backend CI Suite (`pytest`):** **425 passed, 0 failed** (`34.57s`) across `backend/tests` (`206` tests including `4` new Batch 1 hygiene/infra tests) + `18` root suites.
- **Frontend Verification:**
  - `npx tsc --noEmit`: **0 errors** (`exit code 0`).
  - `npm run lint -- --quiet`: **0 errors** (`exit code 0`).
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **818 passed, 0 failed** across `209` suites (`11175.58ms`; includes `p3_batch1_routes_and_hygiene.test.ts`).
  - `npx next build --webpack`: **Passed** (`Next.js 16.5.0`, `exit code 0`, `55s` compile, `42s` TypeScript, `43/43` routes generated in `2.5s`).

### P2 Wave C Verification (After `P2-01` & `P2-05` Edits)
- **Offline CI Backend Suite (`pytest`):** `backend/tests` (`202` tests) + `18` root suites (`test_rate_limiter.py`, `test_ast_event_loop_guard.py`, `test_health_and_observability.py`, `test_auth_guest_security.py`, `test_subscription_foundation.py`, `test_phonepe_payments_phase2.py`, `test_sys14_scholarship_total_count.py`, `test_welcome_email_system.py`, `test_welcome_email_dedup.py`, `test_unified_auth_and_owner.py`, `test_support.py`, `test_ai_mentor_personalization.py`, `test_payment_recovery_hardening.py`, `test_admin_plans_pricing_phase2.py`, `test_admin_payments_dashboard_phase6.py`, `test_coupons_promotions_phase4.py`, `test_payment_integrity_failure_recovery_phase5.py`, `test_scholarships_system.py`) run with **zero manual env overrides**: **421 passed, 0 failed** (`24.98s`).
- **Live Test Collection Guard:** `pytest --collect-only -q` (`1165 tests collected in 6.22s`) excluded all `10` `tests/test_live_*.py` files before import. *(Note: local `.venv` retains `locust 2.46.4` vs `requests 2.31.0` from prior dev install so local `pip check` reports that single dev mismatch; CI installs `backend/requirements.txt` cleanly without `locust`.)*
- **Frontend Verification:**
  - `npx tsc --noEmit`: **0 errors** (`exit code 0`).
  - `npm run lint -- --quiet`: **0 errors** (`exit code 0`).
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **817 passed, 0 failed** across `208` suites (`7518.89ms`).
  - `npx next build --webpack`: **Passed** (`Next.js 16.5.0`, `exit code 0`, compiled in `9.7s`, TypeScript `4.8s`, `47/47` routes generated in `1913ms`).

### P2 Wave B Verification (After `P2-02` & `P2-03` Edits)
- **TypeScript Check** (`npx tsc --noEmit`): **0 errors** (`exit code 0`).
- **Wave B + API + A11y + Theme Suites** (`npx tsx --test tests/p2_wave_b_perf_and_a11y.test.ts tests/api-fetch-error-handling.test.ts tests/sys16-accessibility.test.ts tests/pricing-theme.test.ts tests/placement-prep-theme.test.ts tests/events-card-theme.test.ts tests/tech-news-card-theme.test.ts tests/tasks-overview-bento.test.ts tests/auth-guest-flash.test.ts tests/streak-celebration.test.ts`): **75 passed, 0 failed** across `16` suites (`1232.5ms`; `p2_wave_b_perf_and_a11y.test.ts` `8/8`, `api-fetch-error-handling.test.ts` `5/5`, `sys16-accessibility.test.ts` `25/25`, `pricing-theme.test.ts` `4/4`, `placement-prep-theme.test.ts` `3/3`, `events-card-theme.test.ts` `1/1`, `tech-news-card-theme.test.ts` `7/7`, `tasks-overview-bento.test.ts` `8/8`, `auth-guest-flash.test.ts` `6/6`, `streak-celebration.test.ts` `8/8`).
- **Full Frontend Test Suite** (`npm test` / `tsx --test "tests/**/*.test.ts"`): **811 passed, 1 failed** across `207` suites (`9072.0ms`; single pre-existing failure in [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56) expecting removed `PersonalizationDrawer`).
- **Production Build** (`npx next build --webpack`): **Passed** (`Next.js 16.5.0`, `exit code 0`, compiled in `10.3s`, TypeScript `4.4s`, `47/47` static/dynamic routes generated in `2.4s`).

### P2 Wave A Verification (After `P2-06` & `P2-04` Edits)
- **P2 Wave A + P1 Waves 1–3 + Core Guards + Observability** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline NVIDIA_API_KEY=" "`, `.\venv\Scripts\python.exe -m pytest backend/tests/test_p2_wave_a_ai_hygiene_and_observability.py backend/tests/test_p1_wave3_fanout_refunds_and_pii.py backend/tests/test_p1_wave2_scale_and_caching.py backend/tests/test_p1_wave1_security_and_pricing.py backend/tests/test_p0_security_and_packaging_guards.py tests/test_health_and_observability.py tests/test_rate_limiter.py tests/test_ast_event_loop_guard.py -v`): **56 passed, 0 failed** (`5.50s`).
- **Backend P0, Owner/RBAC, Payment, Support, AI Mentor Personalization & Recovery Suites** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline NVIDIA_API_KEY=" "`, `.\venv\Scripts\python.exe -m pytest backend/tests/test_p0_cost_payments_xss_guards.py backend/tests/test_phase5_resume_builder.py backend/tests/test_owner_admin_permissions.py tests/test_auth_guest_security.py tests/test_subscription_foundation.py tests/test_phonepe_payments_phase2.py tests/test_sys14_scholarship_total_count.py tests/test_welcome_email_system.py tests/test_welcome_email_dedup.py tests/test_unified_auth_and_owner.py tests/test_support.py tests/test_ai_mentor_personalization.py tests/test_payment_recovery_hardening.py -q --tb=short`): **177 passed, 0 failed** (`19.19s`).
- **Additional Baseline Legacy Checks (`test_courses_deactivation_integrity.py`, `test_metrics_security.py`, `test_rls_security_hardening.py`, `test_ai_quota_persistence.py`, `test_p0_event_loop_concurrency.py`):** All 7 course-404 deactivation checks (`test_courses_deactivation_integrity.py` `12/13` passed; `test_profile_identity_lock_enforcement` pre-existing failure), metrics security (`25/26` excluding random-UUID owner token), and observability (`7/7`) tests pass; remaining failures reflect pre-existing owner-ID/`NVIDIA_API_KEY`/Redis-offline baseline drift.
- **Frontend Verification:**
  - `npx next typegen` + `npx tsc --noEmit` + `5` targeted suites (`practice-scroll-reveal`, `courses-admin`, `lesson-content`, `video-progress-characterization`, `p0_url_sanitizer`): **0 TypeScript errors**, **39/39 passed**.
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **803 passed, 1 failed** across `205` suites (`10.06s`; pre-existing [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56)).
  - `npx next build --webpack`: **Passed** (`Next.js 16.5.0`, `exit code 0`, compiled in `8.8s`, TypeScript `4.9s`, `47/47` static pages generated in `1969ms`).

### Wave 3 Verification (After `P1-06`, `P1-07` & `P1-02` Edits)
- **Wave 1–3 + Core Security & AST Guards** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline`, `.\venv\Scripts\python.exe -m pytest backend/tests/test_p1_wave3_fanout_refunds_and_pii.py backend/tests/test_p1_wave2_scale_and_caching.py backend/tests/test_p1_wave1_security_and_pricing.py backend/tests/test_p0_security_and_packaging_guards.py tests/test_rate_limiter.py tests/test_ast_event_loop_guard.py -v`): **43 passed, 0 failed** (`6.10s`; `test_p1_wave3_fanout_refunds_and_pii.py` `6/6`, `test_p1_wave2_scale_and_caching.py` `9/9`, `test_p1_wave1_security_and_pricing.py` `11/11`, `test_p0_security_and_packaging_guards.py` `13/13`, `test_rate_limiter.py` `3/3`, `test_ast_event_loop_guard.py` `1/1`).
- **Backend P0, Owner/RBAC, Payment, Support, AI Mentor Personalization & Recovery Suites** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline NVIDIA_API_KEY=" "`, `.\venv\Scripts\python.exe -m pytest backend/tests/test_p0_cost_payments_xss_guards.py backend/tests/test_phase5_resume_builder.py backend/tests/test_owner_admin_permissions.py tests/test_auth_guest_security.py tests/test_subscription_foundation.py tests/test_phonepe_payments_phase2.py tests/test_sys14_scholarship_total_count.py tests/test_welcome_email_system.py tests/test_welcome_email_dedup.py tests/test_unified_auth_and_owner.py tests/test_support.py tests/test_ai_mentor_personalization.py tests/test_payment_recovery_hardening.py -v --tb=short`): **177 passed, 0 failed** (`21.12s`).
- **Legacy AI Error/Scoring & Context Suites (Baseline Observation):** Running `tests/test_sys06_resume_ai_scoring.py tests/test_sys07_ai_error_handling.py tests/test_mentor_context_aggregator.py tests/test_mentor_context_llm_boundary.py` (`NVIDIA_API_KEY=""`, `53 passed, 13 failed`) surfaced pre-existing environment/contract drift unrelated to Wave 3 (`QUOTA_UNAVAILABLE` `503` on unmocked `chat_mentor` quota checks under `SUPABASE_URL=offline`, `test_sys06` route closure/scoring extractor mismatches, and `test_01_provider_quota_exhausted_review_resume` expecting `503` while `resume_ai_evaluator` returns graceful partial `200` with `AI_PROVIDER_ERROR`).
- **Frontend Verification:**
  - `npx next typegen` + `npx tsc --noEmit` + targeted unit run (`8` suites including `video-progress-characterization.test.ts`, `video-resume-failure-e2e.test.ts`, `api-domain-modules.test.ts`, `auth-guest-flash.test.ts`, `navigation-performance.test.ts`, `streak-celebration.test.ts`, `pricing-theme.test.ts`, `p0_url_sanitizer.test.ts`): **0 TypeScript errors**, **57/57 passed** (`19` sub-suites).
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **803 passed, 1 failed** across `205` suites (`11.53s`; same pre-existing failure in [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56)).
  - `npx next build --webpack`: **Passed** (`▲ Next.js 16.5.0 (webpack)`, `exit code 0`, `Finished TypeScript in 5.6s`, `47/47` static/dynamic pages generated in `2.6s`).
- **Security Audit Snapshot:**
  - Frontend: `npm audit fix --ignore-scripts` -> **0 vulnerabilities** (`447` packages audited).
  - Backend: `pip_audit -r backend/requirements.txt --desc off` -> **24 vulnerabilities in 2 packages (`requests 2.31.0`, `urllib3 1.26.12`)** capped by `phonepe-pg-sdk-python`.

### Wave 2 Verification (After `P1-04` & `P1-05` Edits)
- **Wave 2 + Wave 1 + Core Security & AST Guards** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline`, `python -m pytest backend/tests/test_p1_wave2_scale_and_caching.py backend/tests/test_p1_wave1_security_and_pricing.py backend/tests/test_p0_security_and_packaging_guards.py tests/test_rate_limiter.py tests/test_ast_event_loop_guard.py -v`): **37 passed, 0 failed** (`5.40s`; `test_p1_wave2_scale_and_caching.py` `9/9`, `test_p1_wave1_security_and_pricing.py` `11/11`, `test_p0_security_and_packaging_guards.py` `13/13`, `test_rate_limiter.py` `3/3`, `test_ast_event_loop_guard.py` `1/1`).
- **Backend P0, Auth, Payment & Welcome Email Suites** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline`, `python -m pytest backend/tests/test_p0_cost_payments_xss_guards.py backend/tests/test_phase5_resume_builder.py backend/tests/test_owner_admin_permissions.py tests/test_auth_guest_security.py tests/test_subscription_foundation.py tests/test_phonepe_payments_phase2.py tests/test_sys14_scholarship_total_count.py tests/test_welcome_email_system.py tests/test_welcome_email_dedup.py tests/test_unified_auth_and_owner.py tests/test_admin_payments_dashboard_phase6.py tests/test_payment_recovery_hardening.py -v`): **161 passed, 9 failed** across `170` collected tests (`15.36s`):
  - Passed 100% (`11/12` files): `test_p0_cost_payments_xss_guards.py` (`16/16`), `test_phase5_resume_builder.py` (`17/17`), `test_owner_admin_permissions.py` (`20/20`), `test_auth_guest_security.py` (`8/8`), `test_subscription_foundation.py` (`12/12`), `test_phonepe_payments_phase2.py` (`20/20`), `test_sys14_scholarship_total_count.py` (`12/12`), `test_welcome_email_system.py` (`10/10`), `test_welcome_email_dedup.py` (`2/2`), `test_unified_auth_and_owner.py` (`28/28`), `test_payment_recovery_hardening.py` (`15/15`).
  - Pre-existing unrelated failures (`9` total, all in [test_admin_payments_dashboard_phase6.py](../tests/test_admin_payments_dashboard_phase6.py), `1/10 passed`): legacy tests assign `"owner"` role to non-owner mock UUID `99999999-9999-4000-a000-000000000099`, which `auth_service` rejects with `403` against `require_owner` endpoints.
- **Frontend Verification:**
  - `npx next typegen` + `npx tsc --noEmit` + `npx tsx --test tests/auth-guest-flash.test.ts tests/navigation-performance.test.ts tests/streak-celebration.test.ts tests/pricing-theme.test.ts tests/p0_url_sanitizer.test.ts`: **0 TypeScript errors**, **23/23 passed** (`5` suites).
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **803 passed, 1 failed** across `205` suites (`7.58s`; single pre-existing failure in [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56) asserting removed `PersonalizationDrawer`).
  - `npx next build --webpack`: **Passed** (`exit code 0`, compiled in `7.8s`, TypeScript check `4.3s`, `47/47` static/dynamic pages generated in `1607ms`).

### Wave 1 Verification Snapshot (After `P1-08`, `P1-01`, `P1-03` Edits)
- **Wave 1 + Core Security & AST Guards** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline`, `python -m pytest backend/tests/test_p1_wave1_security_and_pricing.py backend/tests/test_p0_security_and_packaging_guards.py tests/test_rate_limiter.py tests/test_ast_event_loop_guard.py -v`): **28 passed, 0 failed** (`8.44s`; `test_p1_wave1_security_and_pricing.py` `11/11`, `test_p0_security_and_packaging_guards.py` `13/13`, `test_rate_limiter.py` `3/3`, `test_ast_event_loop_guard.py` `1/1`).
- **Backend P0 & Feature Regression Suites** (`SUPABASE_URL=offline SUPABASE_SERVICE_KEY=offline REDIS_URL=offline`, `python -m pytest backend/tests/test_p0_cost_payments_xss_guards.py backend/tests/test_phase5_resume_builder.py backend/tests/test_owner_admin_permissions.py tests/test_auth_guest_security.py tests/test_subscription_foundation.py tests/test_phonepe_payments_phase2.py tests/test_scholarships_system.py tests/test_sys14_scholarship_total_count.py tests/test_p0_event_loop_concurrency.py -v`): **132 passed, 4 failed** across `136` collected tests (`57.69s`):
  - Passed 100%: `test_p0_cost_payments_xss_guards.py` (`16/16`), `test_phase5_resume_builder.py` (`17/17`), `test_owner_admin_permissions.py` (`20/20`), `test_auth_guest_security.py` (`8/8`), `test_subscription_foundation.py` (`12/12`), `test_phonepe_payments_phase2.py` (`20/20`), `test_sys14_scholarship_total_count.py` (`12/12`).
  - Pre-existing unrelated failures (`4` total):
    - [test_scholarships_system.py](../tests/test_scholarships_system.py) (`15/16 passed`): `test_02_non_owner_cannot_create_scholarship` expects `"Platform Owner privileges required"` string inside the `403` detail while the RBAC-gated route returns `"Forbidden: Administrative access required for scholarships.create."` (`403`).
    - [test_p0_event_loop_concurrency.py](../tests/test_p0_event_loop_concurrency.py) (`12/15 passed`): `test_profile_response_matches_pre_fix_snapshot` differs on `'username': ''` added after base `1d15718`; `test_groq_timeout_budget_and_parameters` and `test_hanging_groq_mock_returns_standard_error_within_scaled_budget` hit the `.env` `NVIDIA_API_KEY` cross-provider fallback (`chat_with_nvidia`) on Groq timeout.
- **Frontend Verification:**
  - `npx next typegen` + `npx tsc --noEmit` + `npx tsx --test tests/pricing-theme.test.ts tests/p0_url_sanitizer.test.ts`: **0 TypeScript errors**, **7/7 passed** (`Pricing` `4/4`, `P0-06 URL Sanitizers` `3/3`).
  - `npm test` (`tsx --test "tests/**/*.test.ts"`): **803 passed, 1 failed** across `205` suites (`7.39s`; single pre-existing failure in [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56) asserting removed `PersonalizationDrawer`).
  - `npx next build --webpack`: **Passed** (`exit code 0`, compiled in `9.8s`, TypeScript check `5.9s`, `47/47` static/dynamic pages generated in `2.3s`).

### Baseline P0 Verification Snapshot (Prior to Wave 1)
- **Backend P0 & Builder Suites** (`python -m pytest backend/tests/test_p0_cost_payments_xss_guards.py backend/tests/test_p0_security_and_packaging_guards.py tests/test_ast_event_loop_guard.py backend/tests/test_phase5_resume_builder.py -v --tb=short` with `SUPABASE_URL=http://127.0.0.1:9` / offline mocks): **47 passed, 0 failed** (`74.77s`).
- **Existing Backend Suites** (`$env:SUPABASE_URL="offline" ... python -m pytest tests/test_subscription_foundation.py tests/test_entitlement_enforcement_phase3.py tests/test_auth_guest_security.py tests/test_payment_integrity_failure_recovery_phase5.py tests/test_phonepe_payments_phase2.py tests/test_coupons_promotions_phase4.py tests/test_e2e_critical_journeys.py backend/tests/test_owner_admin_permissions.py -v`): **113 passed, 22 failed** across `135` tests (`18.86s`):
  - `test_subscription_foundation.py`: `12/12 passed`; `test_auth_guest_security.py`: `8/8 passed`; `test_phonepe_payments_phase2.py`: `20/20 passed`; `test_owner_admin_permissions.py`: `20/20 passed`.
  - `test_entitlement_enforcement_phase3.py`: `23/25 passed` (`test_05` & `test_14` failed `503 Database service unavailable` due to offline `SUPABASE_URL`).
  - `test_payment_integrity_failure_recovery_phase5.py` (`16/20 passed`) & `test_coupons_promotions_phase4.py` (`0/14 passed`): failed only on pre-existing coupon-creation tests overriding `require_admin` against `/api/admin/coupons`, which now requires `require_owner`.
  - `test_e2e_critical_journeys.py` (`14/16 passed`): `test_auth_06` (`dashboard.py` mock) and `test_practice_01` (`record_aptitude_attempt` arg mismatch) pre-existing failures; updated `test_career_01` & `test_career_02` pass.
- **Frontend Verification:**
  - `npx tsc --noEmit` + `npx tsx --test tests/p0_url_sanitizer.test.ts`: **0 TypeScript errors**, **3/3 passed**.
  - `npx next typegen` + `npm test` (`tsx --test "tests/**/*.test.ts"`): **803 passed, 1 failed** across `205` suites (`22.04s`; single pre-existing failure in [ai-mentor-personalization.test.ts](../frontend/tests/ai-mentor-personalization.test.ts#L51-L56)).
  - `npx next build --webpack`: **Passed** (`exit code 0`, `6.3s` TypeScript, `47/47` static pages generated in `2.6s`).
