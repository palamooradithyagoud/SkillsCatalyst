# Security Audit Report — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Audit Method:** Static source inspection across frontend, backend, and Supabase SQL migrations + `npm audit` + `pip_audit` + `pip check` + isolated FastAPI concurrency/fault-injection testing  
**Note on Redaction:** All credentials, API keys, personal emails, phone numbers, and owner account UUIDs are redacted (`<REDACTED_*>`).

---

## Executive Summary & Security Category Scores

| Security Sub-Domain | Score | Primary Rationale |
|---|---:|---|
| **Authentication & Session Security** | **55 / 100** | Strong HS256/ES256/RS256 local JWT verification with `alg="none"` blocked (`backend/services/auth_service.py:151-184`), **but** `"anon"` JWT audience is accepted (`line 255`), unsigned legacy `guest_<12+>` tokens and deterministic raw UUID->guest buckets are accepted (`lines 521-529`), client mounts still trigger `supabase.auth.getUser()` (`frontend/lib/auth.tsx:328`), and personal owner fallback identity constants are committed in `backend/config.py:43-45`. |
| **Authorization, RBAC & Entitlement Enforcement** | **42 / 100** | `require_owner` & `require_admin` validate authenticated JWT roles authoritatively (`backend/services/auth_service.py:338-373`), **but** Supabase RLS exposes entire `tech_news`, `scholarships`, `events`, active `coupons`, and all users' issued `certificates` to anon/authenticated clients; `/api/resume/builder/ai/*`, `/api/resume/extract`, `/api/ai-mentor/roadmaps*`, and `/api/learning/roadmap` (for guests) bypass quota/entitlement limits; and two Resume Builder endpoints lack parent-resource ownership verification (`backend/routers/resume.py:1277,1559`). |
| **OWASP Top 10 / App & API Hardening** | **46 / 100** | Security headers (`X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, `COOP`, prod `HSTS`) are attached by FastAPI (`backend/main.py:187-199`), **but** zero Content-Security-Policy (`CSP`) exists in either `backend/main.py` or `frontend/next.config.ts`; CORS regex `^https://skills-catalyst.*\.vercel\.app$` with `allow_credentials=True` trusts attacker-registered Vercel slugs (`main.py:148-156`); `.svg` image uploads enable stored XSS (`tech_news_service.py:33-34`); Markdown `javascript:` links execute in AI Mentor UI (`frontend/app/ai-mentor/page.tsx:124`); ReportLab XML & Resend HTML templates lack escaping; and 17 npm + 144 Python CVEs exist in installed dependencies. |
| **Rate Limiting & Abuse Prevention** | **40 / 100** | Sliding-window Redis rate limiter returns valid `429` + `Retry-After` headers where applied (`rate_limiter.py:177-185`), **but** relies on leftmost `X-Forwarded-For` when peer IP matches incomplete RFC1918 prefixes (`172.21.*`–`172.29.*` omitted; CIDR strings in `TRUSTED_PROXIES` unparsed), uses non-atomic two-step Redis pipelines with timestamp collision keys (`line 147`), keys by raw `request.url.path` (allowing path-param bypass), falls back to an unbounded per-worker dict, and is absent on payments, coupons, auth, coding sync, and Resume Builder AI routes. |
| **Payment & Coupon Security Integrity** | **48 / 100** | `PHONEPE_ALLOW_UNSIGNED_SANDBOX_WEBHOOK` is absent; webhook verification enforces SHA-256 or HMAC-SHA256 (`phonepe_service.py:182-224`); checkout pricing uses server catalog prices (`payment_service.py:85`). **Critical gaps remain:** `create_order` swallows `payment_transactions` insert failures and skips DB coupon recording on free-pass `merchant_order_id` fallbacks (`payment_service.py:151-174`; `coupon_service.py:613`); `claim_and_provision_payment` RPC skips `max_uses_per_user`/expiry and still activates subscriptions if coupon cap is exhausted; and failed webhook handler omits `.eq("status", "pending")` guards. |

> **Runtime Security Enforcement Note:** Actual Supabase **RLS policy enforcement** against a live Postgres/Supabase instance using `anon` and `authenticated` JWTs is marked **`NOT TESTED`** (isolated staging DB unavailable; findings below are derived from SQL migration analysis in `supabase/migrations/` & `supabase/production/`).

---

## 1. Authentication & Session Audit

### 1.1 Findings
1. **[HIGH] Unsigned Legacy Guest Tokens & Deterministic UUID Bucket Spoofing (`CWE-287`)**
   - **Location:** [auth_service.py](../backend/services/auth_service.py#L500-L535)
   - **Evidence:** `sanitize_or_generate_guest_id()` checks valid HMAC-signed tokens first, then lines `521-523` accept **any** client-supplied `x-session-id` matching `^guest_[a-zA-Z0-9_-]{12,128}$` and upgrade it to a valid signed token (`_sign_guest_id(cleaned)`). Lines `526-529` deterministically map any unauthenticated raw UUID into `guest_<hex[:24]>` and sign it.
   - **Exploitability:** Attackers can enumerate legacy guest sessions, hijack deterministic UUID buckets, or send arbitrary new `guest_<random>` headers per request to obtain infinite fresh guest sessions on `ai_mentor`, `learning`, and `tasks`.
   - **Fix:** Deprecate unsigned legacy token acceptance after migration cutover; always ignore unknown/unverified `x-session-id` values and generate fresh CSPRNG `guest_<secrets.token_hex(16)>` tokens.

2. **[HIGH] Hardcoded Owner PII/UUID Defaults & Historical Secret Literal in Source (`CWE-798`)**
   - **Location:** [config.py](../backend/config.py#L21-L45), [config.py](../backend/config.py#L84-L94), [setup_owner.py](../backend/scripts/setup_owner.py#L25)
   - **Evidence:** Personal `<REDACTED_EMAIL>`, `<REDACTED_USERNAME>`, and `<REDACTED_OWNER_UUID>` are committed as fallback defaults for `RESEND_REPLY_TO`, `OWNER_EMAIL`, `OWNER_USERNAME`, and `OWNER_USER_ID`. `INSECURE_SECRET_DEFAULTS` also preserves a historical production-formatted default secret literal at line `85` (though `validate_startup_config` now aborts startup in production if any default in `INSECURE_SECRET_DEFAULTS` is active).
   - **Fix:** Empty out default fallback PII/UUID strings in source, require explicit deployment env injection, and audit/rotate any tokens historically signed with legacy defaults.

3. **[HIGH] Multi-Worker RBAC Cache Split-Brain on Admin Revocation (`CWE-613`)**
   - **Location:** [Dockerfile.backend](../Dockerfile.backend#L39), [permission_service.py](../backend/services/permission_service.py#L70-L188)
   - **Evidence:** Container image starts `uvicorn backend.main:app --workers 2`. `set_cached_permissions()` writes a 300-second TTL entry into Redis **and** process-local `_IN_MEMORY_PERMS_CACHE` (`lines 160-172`). When an Owner revokes permissions on Worker 1, `invalidate_permission_cache` deletes Redis and Worker 1's local dict (`lines 175-188`), leaving Worker 2's local dict stale for up to 5 minutes during Redis hiccups or degraded fallbacks.
   - **Fix:** Stop caching permissions in process-local dicts when Redis is active (or broadcast invalidation over Redis Pub/Sub) and force Auth session revocation (`sign_out`/short JWT lifetime) upon privilege downgrade.

4. **[MEDIUM] JWT `"aud": "anon"` Accepted & Immature Token Remote Fallback (`CWE-347`)**
   - **Location:** [auth_service.py](../backend/services/auth_service.py#L174-L267)
   - **Evidence:** `verify_jwt_token` disables PyJWT audience checking (`"verify_aud": False` at `line 182`) and manually permits `"anon"` in lines `253-266`. `ImmatureSignatureError` (`line 203`) clears local rejection and falls back to synchronous remote `sb.auth.get_user(jwt=clean_token)` (`line 226`). Additionally, every request for users lacking `app_metadata.role` executes a synchronous PostgREST `profiles.role` lookup (`lines 77-88`).
   - **Fix:** Enforce `audience="authenticated"` strictly; fail closed on tokens outside clock-skew `leeway`; sync roles cleanly into Supabase `app_metadata`.

5. **[MEDIUM] Frontend/Backend Admin Role Drift & Wildcard Vercel Preview Trust**
   - **Location:** [middleware.ts](../frontend/lib/supabase/middleware.ts#L95-L119), [authRedirect.ts](../frontend/lib/authRedirect.ts#L134-L307)
   - **Evidence:** Next.js middleware only checks `app_metadata?.role === "owner" || "admin"` (omitting `"editor"` permitted by `backend/services/auth_service.py:367` and falling back differently from `profiles.role`). `classifyDeploymentEnvironment()` omits `RAILWAY_ENVIRONMENT`, and preview redirect validation accepts arbitrary `x-forwarded-host` values matching prefix rules like `skillscatalyst*.vercel.app` (`lines 288-299`).

---

## 2. Authorization, Entitlements & Supabase RLS Bypasses

### 2.1 Critical Catalog, PII & Promo Bypasses via Direct Supabase PostgREST (`anon` / `authenticated`)
Using the public `NEXT_PUBLIC_SUPABASE_ANON_KEY` and project URL visible in frontend bundles, callers bypass FastAPI routes entirely on tables whose RLS policies expose data directly:
1. **[CRITICAL] Public Certificate Enumeration (`certificates`)** — [20261012_remediate_supabase_linter_warnings.sql](../supabase/migrations/20261012_remediate_supabase_linter_warnings.sql#L169-L174) defines `"Public verification of issued certificates" FOR SELECT TO anon, authenticated USING (status = 'issued')`, enabling bulk enumeration of all issued student certificates and snapshot JSONB metadata instead of single-ID verification lookups.
2. **[CRITICAL] Paid/Limited Catalog Exposure (`tech_news`, `scholarships`, `events`)** — [20260921_create_tech_news_system.sql](../supabase/migrations/20260921_create_tech_news_system.sql#L127-L135), [20260921_create_scholarships_table.sql](../supabase/migrations/20260921_create_scholarships_table.sql#L65-L71), [20260921_create_events_table.sql](../supabase/migrations/20260921_create_events_table.sql#L73-L79), and [20260922_fix_profile_tables_anon_grants.sql](../supabase/migrations/20260922_fix_profile_tables_anon_grants.sql#L64-L66) permit direct `SELECT` to `anon, authenticated`, bypassing FastAPI's 2-story free limit on Tech News (`backend/routers/tech_news.py:38-53`) and any scholarship paywalls.
3. **[CRITICAL] Active Promotional Coupon Enumeration (`coupons`)** — [20261021_admin_coupons_and_promotions.sql](../supabase/migrations/20261021_admin_coupons_and_promotions.sql#L127-L131) lets any logged-in student query `/rest/v1/coupons?is_active=eq.true` directly via PostgREST to dump all internal/influencer/100%-off promo codes.
4. **[CRITICAL] Unrevoked `SECURITY DEFINER` RPCs (`sync_past_due_tasks`, `record_daily_login`, `recalculate_user_level`)** — [20261025_add_past_due_status_and_system.sql](../supabase/migrations/20261025_add_past_due_status_and_system.sql#L20-L34) and [20260904_profile_zero_init_and_daily_streak.sql](../supabase/migrations/20260904_profile_zero_init_and_daily_streak.sql#L74-L196) expose `SECURITY DEFINER` functions to `PUBLIC`/`anon`/`authenticated` without `auth.uid()` checks, permitting cross-tenant task state mutation and arbitrary `p_user_id` XP/streak forgery.
5. **[HIGH] Quiz & Aptitude Answer-Key Exposure (`quiz_options`, `aptitude_questions`)** — [20260925_create_course_system_foundation.sql](../supabase/migrations/20260925_create_course_system_foundation.sql#L447-L462) and [08_quantitative_aptitude_prep.sql](../supabase/production/08_quantitative_aptitude_prep.sql#L27-L35) expose `is_correct`, `correct_index`, `answer_text`, and `solution_text` via `SELECT` policies.

### 2.2 Server-Side Entitlement Bypasses & IDORs in FastAPI Routers
- **Resume Builder & AI Writer Completely Ungated:** `POST /api/resume/extract` ([resume.py](../backend/routers/resume.py#L335-L424)) requires zero auth; `/builder/documents*`, `/builder/ai/improve-bullet`, `/improve-summary`, `/improve-project`, `/builder/ai/writing-feedback`, `/builder/optimize/*`, and `/builder/export/*` (`lines 1266-1655`) enforce only `get_current_user_id` with **zero `require_entitlement`, zero AI quota consumption, and zero rate limits**.
- **AI Mentor & Roadmaps Guest Bypass:** `DEFAULT_FREE_ENTITLEMENTS` ([subscription.py](../backend/models/subscription.py#L183-L184)) sets `limit=None` on both `ai_mentor` and `roadmaps`, while [subscription_service.py](../backend/services/subscription_service.py#L347-L348) returns `DEFAULT_FREE_ENTITLEMENTS` to all non-UUID guests. Thus `ai_mentor.py` (`/chat`, `/learning-profile`, `/roadmaps`, `/skill-gap-analysis`, `/weekly-review`) and [learning.py](../backend/routers/learning.py#L306-L337) (`/roadmap` skips quota check when `not is_valid_uuid`) allow unlimited free/guest LLM calls. Runtime test F2a verified free AI chat succeeds (`200`) with zero quota deduction even during Redis failure (`ALLOW_IN_MEMORY_QUOTA_FALLBACK=false`).
- **Missing Scholarship Detail Limit Check:** [scholarships.py](../backend/routers/scholarships.py#L48-L63) checks `require_entitlement` on `/{scholarship_id}`, without checking whether the ID lies within an account's `entitlement.limit` (unlike `tech_news.py:80-93`).
- **Practice & Tech News Search-Before-Slice:** `GET /api/practice/questions/{company}` and `GET /api/tech-news?search=...` filter the dataset before truncating results, allowing enumeration beyond free preview caps.
- **Resume Builder BOLA (`resume.py:1277,1559`):** `create_builder_document_endpoint` accepts `payload.resume_series_id` and `create_optimization_session_endpoint` accepts `payload.document_id` without verifying ownership by `current_user_id`.

---

## 3. OWASP Top 10, XSS, Injection & Header Audit

| Risk | Location | Verified Details |
|---|---|---|
| **CORS Wildcard Origin Trust (`CWE-942`)** | [main.py](../backend/main.py#L148-L156) | `allow_origin_regex=r"^https://skills-catalyst.*\.vercel\.app$"` combined with `allow_credentials=True` and `allow_headers=["*"]` allows any third-party Vercel app named `skills-catalyst-<anything>.vercel.app` to perform credentialed cross-origin requests. |
| **Missing `Content-Security-Policy` (`CWE-693`)** | [next.config.ts](../frontend/next.config.ts#L1-L55), [main.py](../backend/main.py#L187-L199) | Zero `headers()` configuration exists in Next.js (`next.config.ts`). Neither frontend nor backend emits a `Content-Security-Policy` header; HSTS is only emitted when `ENVIRONMENT` equals `"production"`/`"prod"`. Note: 4 `dangerouslySetInnerHTML` instances in `frontend/` (`layout.tsx:114`, `AnimatedFlameMascot.tsx:250,356`, `ai-chat-input.tsx:962`) were verified to inject static strings only (not user input). |
| **Stored SVG XSS on Uploads (`CWE-79`)** | [tech_news_service.py](../backend/services/tech_news_service.py#L33-L34), `event_service.py:610-687`, `scholarship_service.py:505-573` | Accepts `.svg` (`image/svg+xml`) uploads without SVG sanitization or magic-byte verification, storing active scriptable SVG assets on public storage origins (`event_service.py` also includes local FS / `data:` URI fallback). |
| **DOM XSS via Unsanitized Link Schemes (`CWE-79`)** | [ai-mentor/page.tsx](../frontend/app/ai-mentor/page.tsx#L119-L131), [ScholarshipDetailView.tsx](../frontend/components/explore/ScholarshipDetailView.tsx#L113) | Markdown links render directly into `<a href={linkMatch[2]}>` and `scholarship.application_url` without verifying `http:`/`https:` protocols, enabling `javascript:` payload execution on click. |
| **ReportLab XML Markup Injection (`CWE-91`)** | `backend/services/resume_pdf_service.py:125-268`, `resume_report_service.py:329-469` | Unescaped candidate resume fields/bullets interpolate directly into ReportLab `Paragraph()` XML markup strings (UI manipulation or XML parser HTTP 500 crash). |
| **HTML Email Injection & Unauthenticated Abuse (`CWE-79`)** | [support.py](../backend/routers/support.py#L71-L185), `email_service.py:92-164` | `POST /api/support/ticket` (unauthenticated, no CAPTCHA, only IP rate limit) injects unescaped `payload.name`, `payload.subject`, `payload.message` into HTML emails sent to both the support inbox and arbitrary `payload.email` victims. `email_service.py` also injects unescaped `full_name` in welcome emails. |
| **Coding Sync Outbound URL Path Tricks (`CWE-918`)** | `backend/routers/profile.py:83-396,1185-1205` | Triggers 7+ outbound HTTP fetches (`leetcode`, `codeforces`, `codechef`, `github`, etc.) using unvalidated username segments with `follow_redirects=True` and zero rate limits. |
| **Internal Stack/DB Error Leaks (`CWE-209`)** | [main.py](../backend/main.py#L254-L270), 40+ service handlers | `validation_exception_handler` reflects full `exc.errors()` (which include raw Pydantic failure structures); `moods.py`, `resume.py`, `progress_service.py`, `playlist_service.py`, `skillbits_service.py`, `scholarship_service.py`, and `tech_news_service.py` return raw `str(e)` strings to HTTP clients. |

---

## 4. Dependency Vulnerabilities (Observed Runtime Scans)

| Ecosystem | Command Run on `602675c` | Observed Output |
|---|---|---|
| **Frontend (`npm audit`)** | `cd frontend ; npm audit` | **17 vulnerabilities (`2 critical`, `8 high`, `7 moderate`)**, including `next`, `cross-spawn`, `postcss`, `sharp`, `dompurify`, `zod`, `nanoid`, `brace-expansion`, `js-yaml`, `minimatch`, `source-map-js`, `typescript-eslint`. *(Also lockfile drift observed: `package.json`/`package-lock.json` pin `next` `16.2.12` while installed `node_modules/next` is `16.5.0`.)* |
| **Backend (`pip-audit`)** | `.\venv\Scripts\python.exe -m pip_audit --local` | **144 known vulnerabilities across 15 packages**, notably `aiohttp 3.14.3`, `pyjwt 2.13.0`, `python-multipart 0.0.22`, `requests 2.31.0`, `urllib3 1.26.12`, `werkzeug 3.1.8`, `pypdf 6.10.2`, `python-dotenv 1.0.1`, `brotli 1.2.0`, `certifi 2026.7.22`, `msgpack 1.2.1`, `multidict 6.7.1`, `pip 26.1.2`, `pyasn1 0.6.4`, `soupsieve 2.9.1`. |
| **Backend Manifest (`pip check`)** | `.\venv\Scripts\python.exe -m pip check` | **BROKEN ENVIRONMENT:** `locust 2.46.4 has requirement requests>=2.32.2, but you have requests 2.31.0` (downgraded by `phonepe-pg-sdk-python==3.0.0`, while unused dev tool `locust` sits in production `backend/requirements.txt`). |

---

## 5. Rate Limiting & Abuse Controls (`backend/services/rate_limiter.py`)

- **X-Forwarded-For Leftmost Spoofing & CIDR Bug ([rate_limiter.py](../backend/services/rate_limiter.py#L19-L61)):** `TRUSTED_PROXIES` stores unparsed CIDR strings (`"10.0.0.0/8"`, `"172.16.0.0/12"`, `"192.168.0.0/16"`), checking literal `ip in TRUSTED_PROXIES`. The fallback prefix tuple (`line 30`) includes `172.16.`–`172.20.` and `172.30.`–`172.31.`, omitting Docker/cloud bridge subnets **`172.21.` through `172.29.`**. When trusted, `extract_client_key` reads `forwarded.split(",")[0]` (leftmost client-spoofable header!).
- **Non-Atomic Redis Sliding Window & Timestamp Key Overwrites ([rate_limiter.py](../backend/services/rate_limiter.py#L128-L150)):** Executes two uncoupled Redis pipelines (`zcard` check -> separate `zadd`), creating a race window under bursts; furthermore `zadd(key, {str(now): now})` causes concurrent calls within identical float timestamps to collide/overwrite ZSET members. Keying uses `request.url.path` (allowing path-param bucket evasion on `/series/{id}/...`), and `enforce_rate_limit` invokes synchronous `extract_client_key` again directly on the async event loop on `429`.
- **Unprotected Critical Routes:** `/api/payments/create-order`, `/api/payments/validate-coupon` (promo brute-force), `/api/auth/welcome-email`, `/api/profile/check-username`, `/api/profile/coding`, `/api/learning/roadmap`, `/api/learning/playlist-videos`, `/api/resume/builder/ai/*`, `/api/practice/questions/*`, and `/api/public/certificates/*` all lack `enforce_rate_limit`.

---

## 6. Payment & Coupon Security Audit

- **Transaction Recording Swallow & Coupon Skip ([payment_service.py](../backend/services/payment_service.py#L151-L174); [coupon_service.py](../backend/services/coupon_service.py#L613)):** `PaymentService.create_order` logs and ignores exceptions inserting into `payment_transactions` (`tx_row_id` remains `None`). On 100% free passes (`amount_in_paise == 0`), it passes `merchant_order_id` (`"order_sc_..."`, not a UUID) into `claim_and_record_free_coupon`, which skips DB `coupon_redemptions` & `used_count` increments whenever `is_valid_uuid(payment_transaction_id)` is false, while still activating the subscription (`lines 177-183`). Paid orders during DB insert failures create live PhonePe sessions whose subsequent webhook fails with `HTTP 404`.
- **SQL RPC Coupon Cap Bypass & PostgREST Race ([20261022_payment_integrity_and_recovery.sql](../supabase/migrations/20261022_payment_integrity_and_recovery.sql#L218-L266); [coupon_service.py](../backend/services/coupon_service.py#L515-L521,L640-L646)):** `create_order` creates no coupon reservation hold for paid orders. At webhook time, `claim_and_provision_payment` checks `used_count < max_uses` only (no `max_uses_per_user`, `is_active`, or `expires_at` checks) and if `used_count >= max_uses`, simply skips inserting `coupon_redemptions` while **still provisioning the subscription**. `coupon_service.py` fallback paths do non-atomic `SELECT used_count` -> `UPDATE used_count + 1` guarded only by single-process `threading.RLock()`.
- **Webhook State Machine Flaws ([payment_service.py](../backend/services/payment_service.py#L383,L607-L613,L677)):** Unvalidated `int(amount)` raises HTTP 500 on malformed payloads; failed webhook handler updates `status="failed"` without `.eq("status", "pending")` (risking downgrade of already-succeeded payments on out-of-order callbacks); and out-of-band sync falls back to `tx["amount_in_paise"]` when PhonePe returns `remote_amount is None`.
