# Load & Concurrency Test Report — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`)  
**Target Environment Tested:** **Isolated local FastAPI server (`127.0.0.1:18099`, 1 uvicorn worker)** using isolated_local_bench.py (<appDataDir>/brain/e06620cf-343a-42a5-a772-a4bd8b95d669/load_tests/isolated_local_bench.py) with deterministic offline in-process mocks (`15 ms` simulated PostgREST RTT, `60 ms` simulated Supabase Auth RTT, `35 ms` simulated Groq RTT, in-memory cache/quota stores).  
**Safety Guarantee:** **Zero** packets were sent to live Supabase (`zzjxprhapptjoziwdcro`), live Upstash Redis, Groq, NVIDIA, PhonePe, or Resend.

---

## Important Testing Boundaries (`Tested` vs `NOT TESTED`)

| Scenario | Execution Status | Basis & Boundary Notes |
|---|---|---|
| **Tests A, B, C, D, F (Isolated Backend FastAPI/Middleware/Pool/Semaphore)** | **TESTED LOCALLY (Mocked External Deps)** | Executed cleanly on real `backend.main:app`, real HS256 JWT crypto (`verify_jwt_token`), real AnyIO 40-thread pool, real `ObservableHTTPTransport` middleware telemetry, and real `MAX_CONCURRENT_AI_REQUESTS=6` semaphore. |
| **Test E — 2-Hour Endurance / Soak Test** | **`NOT TESTED`** | Requires 2 continuous hours against isolated staging Postgres, Redis, and Cloud Run/Railway containers. Cannot be validly substituted with short local mock bursts. |
| **Live Supabase GoTrue (200-Login Burst) & Live PostgreSQL PgBouncer Pool** | **`NOT TESTED`** | Only an isolated staging Supabase Pro branch can safely reveal GoTrue rate throttles, TLS handshake costs, and real Postgres row-lock contention (`FOR UPDATE`) without harming live student sessions or free-tier quotas. |
| **Frontend SSR Rendering & Real Mobile Browser Core Web Vitals (Lighthouse)** | **`NOT TESTED` (Runtime)** | Verified statically + via Jest/tsx/ESLint/Next build (`tsc`/`next build` currently fail on TS2344); live browser mobile throttling load tests belong in staging alongside Playwright/Lighthouse CI. |

---

## 1. Test A — Concurrent Active Users Simulation (`50` to `1,000` VUs)

Mixed request distribution across `/health`, `/api/subscriptions/plans`, `/api/scholarships`, `/api/tech-news`, and `/api/subscriptions/me` against 1 isolated uvicorn worker (`15 ms` simulated PostgREST latency per query):

| Concurrency (VUs) | Total Reqs | Wall Time (s) | Throughput (RPS) | `p50` (ms) | `p95` (ms) | `p99` (ms) | `Max` (ms) | Errors (`5xx`) | CPU (%) | Memory RSS (MB) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **50 VUs** | 100 | 0.792 | **126.2** | 293.19 | 608.78 | 733.61 | 733.61 | 0.0% | 108.4% | 153.6 |
| **100 VUs** | 200 | 2.111 | **94.7** | 732.85 | 1,921.96 | 2,029.71 | 2,085.99 | 0.0% | 106.6% | 154.0 |
| **200 VUs** | 400 | 3.507 | **114.0** | 1,324.96 | 3,141.78 | 3,375.05 | 3,412.92 | 0.0% | 110.5% | 155.6 |
| **500 VUs** | 500 | 3.233 | **154.7** | 1,608.56 | 2,970.09 | 3,086.16 | 3,174.65 | 0.0% | 101.0% | 158.0 |
| **1,000 VUs** | 1,000 | 7.084 | **141.2** | 3,498.35 | 6,378.52 | 6,704.90 | 7,044.36 | 0.0% | 109.6% | 163.0 |

### Key Bottleneck Analysis
1. **Hard Throughput Ceiling at `~141–155 RPS` per Worker:** Even with lightweight `15 ms` mocked DB latency, throughput hits a hard ceiling near `150 RPS` and `100–111%` CPU (saturated AnyIO 40-thread worker pool + middleware `asyncio.to_thread(get_optional_user_id)` dispatch + synchronous `profiles` & `subscription` checks on every authenticated request).
2. **Real-World PostgREST Latency Amplification (`7,282` DB calls across `~4,932` benchmark requests):** Real Supabase HTTPS roundtrips over internet WAN (`40 ms–150 ms` per query vs our `15 ms` mock) multiply `p95` latency linearly by **3x–10x**:
   - At **`15 ms`** mock DB RTT, `500` concurrent requests already had **`p95 = 2.97s`**.
   - At real **`60 ms–120 ms`** Supabase PostgREST RTT, `500` concurrent active users hitting synchronous DB-backed routes (`tasks.py`, `moods.py`, `profile.py`, `ai_mentor.py`) will hit **`6.0s` `SUPABASE_HTTP_TIMEOUT`** (`supabase_service.py:111`) and threadpool starvation, even with `--workers 2`.

---

## 2. Test B — Login & Authentication Burst Tests

Simulates `200` near-simultaneous student login/session hydrations (`< 1s` burst vs `10s` ramp) and `500` stress burst hitting `/api/subscriptions/me` (triggering `require_authenticated_user` -> `verify_jwt_token` + `get_user_role` + `get_user_permissions` + `SubscriptionService.get_my_subscription`):

| Test Variant | Concurrency / Rate | RPS | `p50` (ms) | `p95` (ms) | `p99` (ms) | Errors (`5xx`) | Key Takeaway |
|---|---|---:|---:|---:|---:|---:|---|
| **B1: 200 Simultaneous (`HS256` local JWT)** | 200 VUs at once | **155.6** | 665.14 | 1,195.68 | 1,245.18 | 0.0% | Fast local JWT verification still invokes sync `profiles.role` (`auth_service.py:81`) + sync `user_subscriptions` + `payment_transactions` on cache miss. |
| **B2: 200 Over 10 Seconds (`20 req/s`)** | 20 req/s paced | **19.4** | **74.06** | **120.51** | **137.01** | 0.0% | System handles staggered 20/sec logins smoothly (`<140ms` p99) with low CPU (`14.1%`). |
| **B3: 200 Simultaneous (`Remote Auth Fallback`, `60 ms` GoTrue mock)** | 200 VUs at once | **60.4** | **1,324.82** | **3,173.16** | **3,261.66** | 0.0% | **2.57x throughput collapse** when tokens fall back to `sb.auth.get_user()` (`auth_service.py:226`) due to clock skew or missing JWKS keys. |
| **B4: 500 Simultaneous Stress (`HS256`)** | 500 VUs at once | **102.1** | 2,771.58 | 4,284.41 | 4,583.67 | 0.0% | Linear queue buildup approaches `6.0s` DB socket limits. |

> **Client-Side Multiplier Note (`frontend/lib/auth.tsx:328` & `dashboard/page.tsx:63`):** In production, real logins additionally fire `supabase.auth.getUser()` on mount + 3 direct browser Supabase table upserts + triple `syncDailyLoginStreak()` calls, adding heavy Supabase GoTrue `/auth/v1/user` burst load **`NOT TESTED`** here.

---

## 3. Test C — Mixed Real User Activity (`80` Active Workers cycling for `10s`)

Weighted mix: 30% `/api/scholarships`, 30% `/api/tech-news`, 20% `/api/subscriptions/me`, 10% `/api/dashboard` (`5` parallel DB queries in `_DASHBOARD_EXECUTOR`), 10% `POST /api/ai-mentor/chat` (`MAX_CONCURRENT_AI_REQUESTS=6` semaphore):

- **Total Completed Requests:** `1,032` in `10.884s` (`94.8 RPS`)
- **Status Codes:** `200 OK = 1,032` (`0.0%` errors; `0` HTTP `429` or `503` under `RATE_LIMIT_AI_RPM=1000`)
- **Latency Distribution:** `p50 = 534.51 ms` | `p95 = 2,098.79 ms` | `p99 = 3,593.33 ms` | **`max = 7,301.75 ms`**
- **Resource Usage:** CPU `111.1%` | Memory RSS `170.1 MB`
- **Observation:** The `3.59s`–`7.30s` tail latency on just 10% AI Mentor requests occurred even with a **`35 ms` mocked LLM** because each `/api/ai-mentor/chat` call queued behind `_ai_semaphore(6)` **and** executed ~16–22 internal DB context/personalization/task calls (`~300ms` total per turn in mocks; `1–3s+` against real Supabase before even contacting Groq).

---

## 4. Test D — Spike & Recovery (`50 -> 500 -> 1,000 -> 50`)

| Phase | RPS | `p50` (ms) | `p95` (ms) | `p99` (ms) | Errors (`5xx`) | RSS (MB) |
|---|---:|---:|---:|---:|---:|---:|
| **Phase 1: Baseline `50` VUs** | 123.1 | 303.72 | 698.08 | 782.63 | 0.0% | 169.9 |
| **Phase 2: Spike `500` VUs** | 137.0 | 1,866.59 | 3,323.43 | 3,477.14 | 0.0% | 170.3 |
| **Phase 3: Peak `1,000` VUs** | 146.2 | 3,231.07 | 6,278.93 | 6,601.03 | 0.0% | 174.1 |
| **Phase 4: Cooldown `50` VUs** | 139.2 | **253.65** | **637.20** | **692.26** | **0.0%** | 174.1 |

**Finding:** FastAPI/AnyIO recovered cleanly back to baseline latencies (`p95 = 637 ms`) and bounded RSS (`174.1 MB`, `+4.2 MB` across the spike) with no deadlock or worker crash when downstream PostgREST responded quickly. However, remember **Test D did NOT exercise blocking `async def` routes (`/api/tasks`, `/api/moods`, `/api/resume/builder/ai/*`)**, where slow downstream calls freeze the entire event loop for every endpoint on that worker.

---

## 5. Test F — Dependency Failure & Recovery Verification

| Fault Injected | Observed Behavior Under Fault | Recovery After Fault Cleared | Verdict |
|---|---|---|---|
| **DB Outage (`httpx.ReadTimeout`) on `GET /api/subscriptions/me`** | Degraded gracefully to Free tier fallback (`HTTP 200`, `is_premium=False`) | Returned `HTTP 200` normally | **PASS (Graceful Degraded Read)** |
| **DB Outage (`httpx.ReadTimeout`) on `GET /api/tasks`** | Returned unhandled **`HTTP 500`** (internal handler error instead of `503` graceful message; plus runs synchronously inside `async def`) | Returned `HTTP 200` cleanly | **PARTIAL / NEEDS `async` -> `def` + `503` Handling** |
| **Redis Outage (`ALLOW_IN_MEMORY_QUOTA_FALLBACK=false`) on Free Student `POST /api/ai-mentor/chat`** | **Returned `HTTP 200`** — bypassed quota storage unavailability check completely because `DEFAULT_FREE_ENTITLEMENTS.ai_mentor.limit` is `None` (`ai_mentor.py:454`)! | `HTTP 200` | **FAIL (Quota Bypass Bug Proven at Runtime)** |
| **Redis Outage (`ALLOW_IN_MEMORY_QUOTA_FALLBACK=false`) when `limit=5` Configured** | Properly failed closed with **`HTTP 503`** (`QUOTA_UNAVAILABLE`) | Recovered cleanly to **`HTTP 200`** | **PASS (Once `limit != None`)** |
| **Groq AI Provider Failure (`502` / `AIProviderUnavailableError`) with `limit=5`** | Returned structured **`HTTP 502`**, **refunded reservation slot** (`quota before=0`, `after_fail=0`) | Subsequent call returned **`HTTP 200`** & incremented quota cleanly to **`1`** | **PASS (`/chat` path verified; note `/review-resume` still fails to refund on provider error due to caught exception in `resume_ai_evaluator.py:315-339`)** |

---

## 6. Standalone Staging Load-Test Scripts (Ready for Provisioned Staging)

Created outside the repository (zero working-tree edits) in `<appDataDir>/brain/e06620cf-343a-42a5-a772-a4bd8b95d669/load_tests/`:
1. isolated_local_bench.py (<appDataDir>/brain/e06620cf-343a-42a5-a772-a4bd8b95d669/load_tests/isolated_local_bench.py) — Zero-quota local benchmark (`Tests A, B, C, D, F`).
2. locustfile_staging.py (<appDataDir>/brain/e06620cf-343a-42a5-a772-a4bd8b95d669/load_tests/locustfile_staging.py) — Python Locust mixed student workload for isolated staging (`-u 500 -r 25`).
3. k6_staging_suite.js (<appDataDir>/brain/e06620cf-343a-42a5-a772-a4bd8b95d669/load_tests/k6_staging_suite.js) — k6 load/spike/200-auth-burst & 2-hour endurance (`RUN_ENDURANCE=1`) suite.
4. README_STAGING_LOAD_TESTS.md (<appDataDir>/brain/e06620cf-343a-42a5-a772-a4bd8b95d669/load_tests/README_STAGING_LOAD_TESTS.md) — Exact execution commands and staging safety guardrails.
