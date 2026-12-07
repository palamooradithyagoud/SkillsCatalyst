# Prioritized Fix Plan & Issue Register — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Target Capacity:** Production readiness for **200 simultaneous logins** and **500 concurrently active students**, zero unauthenticated AI/payment/data exploits, and deterministic CI/CD release gates.

---

## 1. Master Issue Register (`P0` – `P3`)

### `P0` — Release Blockers (Fix Immediately Before Any Traffic Growth or Marketing Launch)

| ID | Category | Issue & Location | Impact |
|---|---|---|---|
| **P0-01** | Build & CI | **Production Build & Typecheck Broken (`TS2344`)**: `export const sampleResumeData` & `blankResumeData` inside [resume-builder/page.tsx](../frontend/app/career/resume-builder/page.tsx#L66). | `npx tsc --noEmit`, `npx next build`, and `Dockerfile.frontend` cannot build `main`. |
| **P0-02** | DB Security (RLS) | **Public Certificate Enumeration & Paid Catalog Bypass**: `certificates` (`USING (status = 'issued')` in `20261012:170-174`), `tech_news` (`20260921`), `scholarships` (`20260921`), `events` (`20260921`), `coupons` (`20261021:127-131` exposes active promo codes to students). | Direct PostgREST API calls dump all user certificates, paid/limited catalogs, and secret 100%-off promo codes. |
| **P0-03** | DB Security (RPC) | **Unrevoked `SECURITY DEFINER` RPCs (`sync_past_due_tasks`, `record_daily_login`, `recalculate_user_level`) & Answer-Key Leaks (`quiz_options.is_correct`, `aptitude_questions`)**: `20261025:20-34`, `20260904:74-196`, `20260925:447`, `08_quantitative_aptitude_prep.sql:27`. | Cross-tenant task corruption, arbitrary `p_user_id` XP/streak forgery, and quiz/aptitude answer keys downloadable via anon key. |
| **P0-04** | AI Cost & Entitlements | **Unlimited Free/Guest AI Bypass & Unprotected `/builder/ai/*`**: `DEFAULT_FREE_ENTITLEMENTS` (`subscription.py:183-184`) leaves `AI_MENTOR`/`ROADMAPS` `limit=None`; guests skip limits (`subscription_service.py:347`, `learning.py:319`); `/api/resume/builder/ai/*` (`resume.py:1454-1508`) runs sync `chat_with_groq()` with zero auth quotas/rate limits/prompt bounds; `/api/resume/extract` is unauthenticated; `auth_service.py:521` accepts forged unsigned `guest_` strings. *(Verified at runtime: `/chat` bypassed Redis fail-closed `503`.)* | Unbounded Groq/NVIDIA credit drain (`~₹54k+/mo` at 10k free MAUs or `₹7.5k/day` script attack) and direct uvicorn worker event-loop freeze. |
| **P0-05** | Payments & Coupons | **`create_order` DB Error Swallow & Coupon Over-Redemption Race**: `payment_service.py:151-174` swallows DB failures and passes `order_sc_*` non-UUID into `claim_and_record_free_coupon` (`coupon_service.py:613` skips DB accounting); `claim_and_provision_payment` (`20261022:143,230`) ignores `max_uses_per_user`/expiry, fails `FOR UPDATE` on first-time buyer, and still provisions subscriptions when coupon is exhausted; failed webhook lacks `.eq("status","pending")` guard (`payment_service.py:607`); `resume_builder_service.py:644` sends non-UUID `"analysis-..."` to UUID PK. | Double active subscriptions, untracked free coupon redemptions, PhonePe 404 orphaned payments, and delayed failure overwrites. |
| **P0-06** | App Security (XSS) | **Stored SVG XSS, AI Markdown `javascript:` XSS & ReportLab XML / Email HTML Injection**: `tech_news_service.py:33-34` allows `.svg`; `ai-mentor/page.tsx:124` & `ScholarshipDetailView.tsx:113` assign unvalidated `<a href>`; `resume_pdf_service.py` / `resume_report_service.py` interpolate unescaped XML; `support.py:98` sends unauthenticated HTML emails. | Client script execution, ReportLab PDF 500 crashes, and phishing emails from SkillsCatalyst's Resend domain. |
| **P0-07** | Event Loop Stalls | **Synchronous DB/AI/Email/File I/O Inside `async def` Handlers**: All 9 routes in `tasks.py`, 3 in `moods.py` (`test_ast_event_loop_guard.py` failing on `main`), `subscriptions.py:62` (`phonepe_webhook`), `resume.py`, `learning.py:321`, `practice.py:89`, `support.py:73`, `skillbits_service.py:748-894`. | Any slow DB/network/CPU operation blocks the single-threaded uvicorn asyncio event loop for all concurrent students on that worker. |
| **P0-08** | Database & Infra | **Free-Tier Supabase (`zzjxprhapptjoziwdcro`), Broken `requirements.txt` & Missing PITR Backups**: Free Supabase (`500 MB`, daily pause, no backups/PITR), `locust>=2.30.0` conflicting with `requests==2.31.0` in prod `requirements.txt` (`pip check` failed), `48` out-of-order SQL migrations (`11` same-day collisions, `20260904` destructive progress wipe), and unguarded `delete_all_auth_users.py`. | Unrecoverable financial/student data loss, broken Docker installs, and inability to provision clean staging. |

### `P1` — High-Severity Security, Scale & Integrity Defects (Fix Within Sprint 1–2)

| ID | Category | Issue & Location | Impact |
|---|---|---|---|
| **P1-01** | Security (Auth & CORS) | **Wildcard Vercel CORS (`skills-catalyst*.vercel.app`) + Missing CSP + `"anon"` JWT Audience**: `main.py:148-156`, `next.config.ts`, `auth_service.py:182,255`. | Third-party `.vercel.app` origins gain credentialed CORS access; no CSP mitigation; `"anon"` audience tokens accepted. |
| **P1-02** | Security (Secrets & PII) | **Hardcoded Owner PII/UUID (`config.py:43-45`) & Public Contact PII (`support.py:14-24`) + `17` npm / `144` Python CVEs (`pip_audit`)**. | Exposed founder targeting info & outdated vulnerable HTTP/multipart/PDF/Next dependencies. |
| **P1-03** | Rate Limiting | **XFF Leftmost IP Spoofing, Missing `172.21–29.*` CIDRs, Non-Atomic Redis ZADD Collision & Unprotected Routes**: `rate_limiter.py:19-186`; missing limits on `/payments/*`, `/auth/*`, `/profile/coding`, `/learning/roadmap`. | Attackers spoof `X-Forwarded-For` or path params to bypass limits, brute-force coupons, or scrape coding sites via backend. |
| **P1-04** | Multi-Worker Split-Brain | **Process-Local Caches/Locks & Volatile Observability**: `--workers 2` (`Dockerfile.backend:39`) splits `_PLAN_ENTITLEMENTS_CACHE`, `_IN_MEMORY_PERMS_CACHE`, `_reconciliation_batch_lock`, `_MOCK_*`, SQLite `welcome_email_events.db`, and unsynchronized `O(n)` `observability.py` lists; `cache_service.py:58` latches Redis permanently off on boot failure. | Revoked admins retain access up to 300s on sibling worker; permanent Redis disablement after startup blip. |
| **P1-05** | 200-Login / 500-Active Bottlenecks | **Login Auth Storm, Per-Request Role Queries & Single 50-Conn `httpx` Pool**: `auth.tsx:328` calls `getUser()` on mount; `auth_service.py:81` queries `profiles.role` sync; `subscription_service.py:211` queries `payment_transactions` on cache miss; `supabase_service.py:123,155` leaks unclosed `httpx.Client` on `force_refresh`. | Login burst hits Supabase Auth throttles & cuts backend RPS 2.57x (`60.4 RPS` under remote fallback). |
| **P1-06** | DB Performance & Integrity | **O(N×5) Notification Storms, 16–22 Query AI Turn Fan-Out, Video Triple-Writes & Missing `UNIQUE` Constraints**: `notification_service.py:310-650`, `ai_mentor.py:510-544`, `progress.ts:16-227`, `09_gamification_*.sql` missing `UNIQUE` (`42P10`). | 500-user event publish fires ~2,500 sequential HTTP calls; video progress amplifies writes 3x; broken `ON CONFLICT` upserts. |
| **P1-07** | Payments & AI Refunds | **Dead Resume Review Quota Refund (`resume_ai_evaluator.py:315-339`) & Broken Streak Pipeline**: Internal catch blocks prevent quota refund on AI timeouts; streak updates happen in browser (`profile.ts:1739`) instead of backend/RPC. | Students lose monthly credits on AI outages; streaks can be forged from DevTools. |
| **P1-08** | Pricing & BOLA Bugs | **Pricing Display Mismatch (`₹299` vs `₹99`) + Resume Builder BOLA + Scholarship Limit Bypass**: `pricing/page.tsx:11`, `SkillsCatalystPricingSection.tsx:91`, `resume.py:1277,1559`, `scholarships.py:48`. | Wrong price shown on SEO/pricing page; cross-user reference links in Builder; free users access any scholarship ID. |

### `P2` — Medium-Severity Reliability, Performance & Quality Gaps (Fix in Sprint 3–4)

| ID | Category | Issue & Location |
|---|---|---|
| **P2-01** | Frontend Build/Quality | **`1,014` ESLint Problems (`532` errors incl. `101` `set-state-in-effect`, `379` `any`) & Failing `ai-mentor-personalization.test.ts` + Lockfile Drift (`next 16.2.12` vs `16.5.0`)**. |
| **P2-02** | Frontend Performance | **`58.17 MB` Uncompressed Media (`41` `unoptimized` `<Image>` / `43` raw `<img`), Un-Split `resume-review` (2,158 LOC), Missing `apiFetch` `AbortController` Timeout & `/career` `popstate` Memory Leak (`career/page.tsx:61-65`)**. |
| **P2-03** | Accessibility & UX | **`293` `outline-none` vs `62` `focus-visible`, Un-Keyboardable `CareerCards` `<div>` Clicks, Forced Dark Mode Override (`layout.tsx:120`), Missing `useReducedMotion` in `>85%` Motion Components (`165` `backdrop-blur`)**. |
| **P2-04** | Observability & Logging | **Dead `redact_sensitive_str()` (`observability.py:25`), PII Emails Logged (`auth.py:75`, `support.py:83`), Raw `str(e)` Leaked in 40+ Endpoints, `/health` Lacks `SELECT 1` Probe & Graceful Shutdown Omits Pool/APScheduler `.close()`**. |
| **P2-05** | Test & CI Hygiene | **Zero GitHub Actions CI/CD, 10 `test_live_*.py` Pointing at `.env` Production Supabase, 138 Failing Backend Tests Across 84 Completed Non-Live Suites + 3 Timeouts (RBAC `'owner'` vs `'admin'` drift, disabled `courses`/SkillBits drift, & unit tests hitting live NVIDIA API from `.env`), Zero React DOM Component Tests**. |
| **P2-06** | AI Tuning & Cleanup | **`personalization_service.py:939` & `smart_planner.py:465` Unescaped XML Prompts, 61s AI Thread Hold vs 25.5s Ceiling, Unused `courses` Dead Code (~3,500 LOC) & `ALL_PROBLEMS_MAP` Duplication**. |

### `P3` — Low-Priority Cleanup & Future Feature Completion

| ID | Category | Issue & Location |
|---|---|---|
| **P3-01** | Repo Hygiene | Remove `debug.log` (44 KB), `frontend/debug.log`, `data/welcome_email_events.db`, duplicate `.sql` indexes (~20 pairs), unused packages (`google-generativeai`, `passlib`, `docx2txt`, `gunicorn`, etc.), and duplicate legal routes (`/privacy` vs `/privacy-policy`, `/terms` vs `/terms-conditions`). |
| **P3-02** | Stubbed Features | Reconcile stubbed/missing features advertised on landing nav (`Interactive Compilers`, `AI Voice Mock Interviews`, `Jobs`/`Internships` Coming Soon cards, `dashboard.py` `has_active_roadmap: False` / zeroed weekly charts, HackerRank hardcoded `"Connected"` stub). |

---

## 2. Step-by-Step Remediation Roadmap

### Phase 1: Emergency Stabilization & Zero-Cost-Leak Fixes (Days 1–4)
1. **Fix Production Build & Typecheck:** Move `sampleResumeData` and `blankResumeData` out of `frontend/app/career/resume-builder/page.tsx` into `frontend/data/career/sampleResumeData.ts`; run `npx tsc --noEmit && npx next build` and `npm test` (update `ai-mentor-personalization.test.ts` or restore test target cleanly).
2. **Plug All Cost & Data Leaks Immediately:**
   - Lock Supabase RLS (`certificates`: restrict to server/exact `verification_id` lookup RPC; `coupons`: revoke student `SELECT`; `tech_news`/`scholarships`/`events`: require `service_role` or tiered policy; `quiz_options`/`aptitude_questions`: strip answer columns from client `SELECT`; revoke `PUBLIC`/`anon`/`authenticated` `EXECUTE` on `sync_past_due_tasks`, `record_daily_login`, `recalculate_user_level`).
   - Set numeric `FREE_AI_MENTOR_MONTHLY_LIMIT` (`e.g., 10`) & `FREE_ROADMAPS_LIMIT` (`e.g., 2`) in `config.py` / `DEFAULT_FREE_ENTITLEMENTS` (never `None`), enforce `require_entitlement` + `reserve_ai_mentor_slot` + `enforce_rate_limit` + `MAX_LLM_PROMPT_CHARS` across `/builder/ai/*`, `/resume/extract`, `/ai-mentor/roadmaps*`, `/learning/roadmap`, and `/scholarships/{id}`.
   - Remove unsigned legacy `guest_` minting once migrated; sanitize Markdown `<a href>`, scholarship URLs, SVG uploads (drop `image/svg+xml`), ReportLab XML, and email HTML templates.
3. **Harden Financial & Webhook Integrity:**
   - Fail closed (`503`) in `PaymentService.create_order` if `payment_transactions` insert fails; add `UNIQUE(user_id)` partial active index on `user_subscriptions`; update `claim_and_provision_payment` to enforce `is_active`, `expires_at`, `max_uses_per_user`, and reject exhausted coupons rather than silently granting Pro; add `.eq("status", "pending")` to failure webhook updates; enforce HTTPS PhonePe fail-closed when `IS_PRODUCTION=True`.

### Phase 2: Concurrency, Caching & Auth Burst Scaling (Days 5–10)
1. **Fix Event-Loop Stalls:** Convert pure sync endpoints (`tasks.py`, `moods.py`, `practice.py`, `subscriptions.py:/webhook/phonepe`) to `def` or async `to_thread` wrappers; route `resume_ai_writer_service.py` through `await run_bounded_ai_call`; move Redis `reserve/commit/release_ai_mentor_slot` off the event loop via `asyncio.to_thread` or `redis.asyncio`. Fix `test_ast_event_loop_guard.py` (`not has_await` blindspot).
2. **Eliminate Login Burst & Pool Starvation:**
   - Sync `app_metadata.role` reliably on login/signup/admin-grant so `auth_service.py` stops querying `profiles.role` synchronously on every protected route; stop accepting `"anon"` `aud`.
   - Remove redundant `supabase.auth.getUser()` mount call in `frontend/lib/auth.tsx:328` (use verified local JWT claims / server middleware); deduplicate `syncDailyLoginStreak` into a single authenticated backend RPC (`auth.uid()` validated).
   - Expand `supabase_service.py` HTTP limits (`max_connections=150`) & close stale clients before refresh; fix `cache_service.py` permanent Redis off-latch with 30s retry + `threading.Lock` + singleflight cache stampede locks; eliminate split-brain process-local permission/entitlement caches.
   - Replace `rate_limiter.py` with atomic Redis Lua script keyed by `route.path`, proper `ipaddress` CIDR parsing + right-to-left `XFF` parsing, and rate-limit auth/payments/coding endpoints.

### Phase 3: Database Hygiene, Upgrade & Frontend Optimization (Weeks 2–4)
1. **Database Cleanup & Staging Promotion:**
   - Upgrade Supabase Free -> **Supabase Pro** with **PITR** (`RPO <= 5 min`), provision a dedicated staging branch, reconcile the `48` `migrations/` vs `production/` drift (`09_*.sql` missing `UNIQUE` constraints, duplicate `idx_skillbits_*` indexes), guard `delete_all_auth_users.py` with `--confirm` + non-prod check, and convert `notification_service.py` O(N×5) broadcasts + video triple-writes to batched RPCs / background worker queues.
2. **Frontend Performance & Build Hygiene:**
   - Move `ai-mentor/page.tsx` & `/pricing` onto server pricing fetch (`₹99 / ₹250`, fix SEO copy drift); optimize `58 MB` raster assets to WebP/AVIF + add Next Image `remotePatterns` so `<Image>` omits `unoptimized`; dynamically split `/career/resume-review` components (`ResumeLivePreview`, PDF exporters); fix `career/page.tsx` listener leak + `293` keyboard focus-outline removals; and resolve ESLint/React hook cascading renders.
3. **CI/CD & Test Pipeline Lock-In:**
   - Remove `locust` from `backend/requirements.txt` into `requirements-dev.txt`, resolve `pip-audit`/`npm audit` CVEs, isolate `tests/test_live_*.py` behind explicit `@pytest.mark.live` staging flags (never run against `.env` prod), disable `NVIDIA_API_KEY` live network calls in unit tests, and add a GitHub Actions workflow blocking merges on `tsc`, `eslint`, `next build`, `pytest` (including AST guard), and `pip check`.
