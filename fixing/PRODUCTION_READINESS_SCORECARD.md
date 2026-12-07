# Production Readiness Scorecard & Capacity Verdict — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Overall Weighted Production Readiness Score:** **`45 / 100` (`NOT PRODUCTION READY`)**

---

## 1. Weighted Overall Production Readiness Scorecard (Section 18 Weights)

| Audit Domain | Weight | Domain Score | Weighted Points | Summary of Observed Evidence & Deductions |
|---|---:|---:|---:|---|
| **Frontend** | 15% | **47 / 100** | **7.05** | Clean API modular structure & dynamic sheet splitting on `/practice`, **but** `tsc`/`next build` FAILS (`TS2344`), `1,014` ESLint problems (`532` errors), `58.17 MB` public assets with `41` `unoptimized` `<Image>` / `43` raw `<img>`, `165` `backdrop-blur` overlays, `293` vs `62` `outline-none`/`focus-visible`, `/pricing` `₹299` vs `₹99` drift, and `ai-mentor` Markdown XSS. |
| **Backend** | 15% | **48 / 100** | **7.20** | Solid webhook signature checks, bounded threadpool AI semaphore, and Redis caching, **but** 24+ `async def` routes/services run synchronous DB/AI/Resend/PDF I/O directly on the event loop (`tasks.py`, `moods.py`, `resume.py`, `subscriptions.py:62`, `support.py`), multi-thousand-line God files, unscalable O(N×5) broadcast loops, and `~3,500+` LOC dead `courses` modules. |
| **Database** | 15% | **43 / 100** | **6.45** | Strong `claim_and_provision_payment` & `get_user_unified_profile` RPC patterns, **but** unreplayable 48-file SQL migration history (11 date collisions, 5 dependency breaks, missing base tables, `20260904` wipe), missing `UNIQUE` constraints (`42P10`), `uuid = text` mismatches, ~20+ redundant indexes, video triple-writes, and Free-tier Supabase (`500 MB`, no PITR). |
| **Authentication & Security** | 20% | **46 / 100** | **9.20** | Authoritative local HS256/JWKS verification & `/api/metrics` protection exist, **but** direct Supabase RLS leaks `certificates`, active `coupons`, `tech_news`, `scholarships`, `quiz_options.is_correct`, & `aptitude_questions`; unrevoked `SECURITY DEFINER` RPCs allow IDOR streaks & global task mutations; unsigned `guest_` token forgery; wildcard Vercel CORS; SVG upload XSS; ReportLab XML injection; and 161 npm/Python advisories. |
| **Performance & Scalability** | 15% | **44 / 100** | **6.60** | Local benchmark hit a ~150 RPS per-worker ceiling even at `15 ms` mocked PostgREST RTT (`p95 = 2,970 ms` at `500` VUs), dropping `2.57x` to `60.4 RPS` under remote Auth lookup (`60 ms`). Synchronous `async def` routes, login `getUser()` + `profiles` DB amplification, non-atomic rate limiters, and multi-worker cache split-brain block scaling to `500` concurrent students. |
| **AI Integration** | 5% | **41 / 100** | **2.05** | Tiered Groq + NVIDIA fallback and Redis Lua `/chat` quota tracking exist, **but** `DEFAULT_FREE_ENTITLEMENTS` (`limit=None`) lets guests/free users bypass AI limits (verified at runtime returning `200 OK` during Redis failure), `/builder/ai/*` runs sync unbounded LLM calls without quotas/rate limits, `resume_ai_evaluator.py` prevents failed review quota refunds, and XML prompt interpolations lack sanitization. |
| **Payment System** | 5% | **48 / 100** | **2.40** | PhonePe SHA-256/HMAC webhook validation and server-side catalog pricing work cleanly, **but** `create_order` swallows DB insert errors (causing 404 webhooks & skipped free-coupon accounting), RPC misses `max_uses_per_user`/expiry and grants Pro on exhausted coupons, first-time buyers lack `user_subscriptions` lock protection, and failed webhooks lack `.eq("status","pending")` guard. |
| **Infrastructure & Monitoring** | 5% | **40 / 100** | **2.00** | Non-root Dockerfiles and structured `X-Request-ID`/lag watchdog exist, **but** zero CI/CD workflows, zero backup/PITR automation (`20/100`), broken `deploy.sh` env list, `/health` omits `SELECT 1`, unclosed shutdown executors/pools, volatile unsynchronized per-worker telemetry, dead `redact_sensitive_str()`, PII emails logged, and raw `str(e)` HTTP leaks. |
| **Testing & Code Quality** | 5% | **42 / 100** | **2.10** | Large 200-file test suite exists, **but** production `next build`/`tsc` fails, ESLint fails (`1,014` issues), `pip check` fails (`locust` vs `requests`), `test_ast_event_loop_guard.py` fails (12 violations), `138` failed tests occurred across `84` completed non-live backend suites (`973` passed + `3` 25s-timed-out suites — due to RBAC drift, disabled `courses`/SkillBits/caching drift & live NVIDIA calls during unit tests), `10` live test files touch prod `.env`, and 0 React DOM tests exist. |
| **TOTAL WEIGHTED SCORE** | **100%** | — | **45.05 / 100** | **`45 / 100` — NOT PRODUCTION READY FOR COMMERCIAL LAUNCH OR 500 CONCURRENT USERS** |

---

## 2. Granular Sub-Category Percentage Breakdown

| Domain | Sub-Category | Score |
|---|---|---:|
| **Frontend** | Architecture (`48%`) • Performance (`42%`) • Responsiveness (`64%`) • Accessibility (`45%`) • Maintainability (`38%`) • Optimization (`44%`) | **47%** |
| **UI/UX** | UI Consistency (`55%`) • Usability (`55%`) • Mobile Responsiveness (`64%`) • Accessibility (`45%`) | **55%** |
| **Backend** | Architecture (`54%`) • Reliability (`48%`) • Performance (`46%`) • Scalability (`42%`) • Maintainability (`50%`) | **48%** |
| **Database** | Design (`50%`) • Query Optimization (`45%`) • Data Integrity (`50%`) • Security (`45%`) • Concurrency & Pooling (`45%`) • Backup & DR (`25%`) | **43%** |
| **Security & Auth** | Authentication (`55%`) • Authorization & RLS (`42%`) • OWASP Hardening (`46%`) • Rate Limiting (`40%`) • DB RLS Security (`45%`) | **46%** |
| **AI Integration** | AI Reliability (`52%`) • AI Security (`38%`) • AI Scalability (`40%`) • AI Cost Efficiency (`32%`) | **41%** |
| **Infra & Quality** | Infrastructure & Scaling (`40%`) • Monitoring & Observability (`45%`) • Testing & Quality (`42%`) • Backup & DR (`20%`) • Cost Efficiency (`55%`) | **41%** |

---

## 3. Section 19: Final Capacity & Readiness Verdict

### Can the Current Platform Safely Handle Target Scale?

1. **500 Concurrently Active Students: `NO (Unstable & Fails Under Realistic Load)`**
   - **Why:** Single-worker FastAPI hits saturation at `~147–155 RPS` with **`p95 = 2.97s`–`3.32s`** even against a `15 ms` mocked local DB (`Test A` & `Test D`). Against real cloud Supabase latency (`60–150 ms` WAN RTT) plus Free-tier Postgres connection limits and synchronous `async def` routes (`tasks.py`, `moods.py`, `resume.py`, `subscriptions.py:62`, `support.py`), request queuing exceeds the `6.0s` `SUPABASE_HTTP_TIMEOUT` (`supabase_service.py:111`), blocks worker event loops, triggers `notification_service` O(N×5) broadcast storms, and leaks split-brain caches/locks across `--workers 2`.
2. **200 Near-Simultaneous Student Logins: `NO for 1-second Burst / MARGINAL Only if Staggered >10s (With Fixes Required)`**
   - **Why:** Even with local HS256 JWT validation, 200 simultaneous `/api/subscriptions/me` requests recorded **`p95 = 1,196 ms`** (`155.6 RPS`) locally, collapsing to **`60.4 RPS` (`p95 = 3,173 ms`)** whenever remote Auth lookup triggers (`Test B`). On top of that, `auth.tsx:328` fires `supabase.auth.getUser()` on mount alongside 3 redundant `syncDailyLoginStreak` calls and 600 direct browser PostgREST upserts — threatening Supabase Auth GoTrue rate limits and session loss (`apiFetch` 401 purge). Smooth staggered logins (`~20/sec` over `10s`, `Test B2`) ran cleanly (`p95 = 120.5 ms`) once auth is cached/local.
3. **Public Commercial Production Launch: `NO — BLOCKED BY P0 DEFECTS`**
   - **Current P0 Blockers Preventing Launch:**
     1. **Broken Frontend Production Build (`TS2344`)** (`Dockerfile.frontend` / `next build` fails).
     2. **Free/Guest Unlimited AI Exploit** (`DEFAULT_FREE_ENTITLEMENTS` `limit=None`, `/builder/ai/*`, unsigned `guest_` tokens -> unbudgeted Groq/NVIDIA cost risk).
     3. **Direct Supabase RLS Leaks** (public dump of issued `certificates`, active `coupons`, `tech_news`, `scholarships`, `quiz_options`/`aptitude_questions` answer keys, unrevoked `SECURITY DEFINER` RPCs).
     4. **Payment & Subscription Integrity Bugs** (`create_order` DB swallow, skipped free-coupon redemption tracking, `claim_and_provision_payment` coupon/first-time-buyer races, `/pricing` `₹299` vs `₹99` mismatch).
     5. **Free-Tier Supabase (`0` PITR backups)** & **Stored/DOM XSS vectors** (`.svg` uploads, AI Markdown `javascript:` links, ReportLab XML, unescaped HTML emails).

### Realistic Safe Capacity on Current Architecture (Before Fixes)
- **Recommended Safe Pre-Fix Limit:** **Development / Private Alpha only (< 25–40 concurrent users, `~5–10` staggered logins/sec)** using non-commercial test accounts (strictly **NOT** open campus launches or paid marketing campaigns) until all **P0 fixes** (`TS2344`, RLS lockdowns, AI quota/rate bounds, `async def` unblocking, payment RPC integrity, and Supabase Pro + PITR) are shipped and verified in an isolated staging run (`locust`/`k6`).
