# Infrastructure, Observability, Testing, Disaster Recovery & Cost Audit — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Scope Inspected:** Root Docker/Cloud manifests, `backend/main.py`, `backend/config.py`, `backend/requirements.txt`, `backend/services/observability.py`, `frontend/next.config.ts`, `.env.example`, all `200+` test/benchmark files, plus observed runtime CLI outputs (`npm test`, `npm run lint`, `npm audit`, `pip_audit`, `pip check`, `pytest`).

---

## Executive Summary & Category Percentage Scores

| Category | Score | Observed Evidence & Rationale |
|---|---:|---|
| **Infrastructure & Deployment** | **40 / 100** | Non-root container users (`appuser`, `nextjs` UID 1001), `output: "standalone"` Next config, and Redis graceful fallbacks exist, **but** zero `.github/` CI/CD workflows, zero `vercel.json`/`railway.toml`/`docker-compose*` configs, `deploy.sh` uses mutable `:latest` tags & omits ~80% of required runtime env vars (`SECRET_KEY`, `SUPABASE_JWT_SECRET`, `PHONEPE_*`, `MUX_*`), `.dockerignore` fails to exclude `*.db` (`welcome_email_events.db`), `--workers 2` splits in-memory state/locks, no `HEALTHCHECK` directives exist, and graceful shutdown omits closing executor/HTTP/Redis/APScheduler pools. |
| **Logging, Monitoring & Observability** | **45 / 100** | Strong `X-Request-ID` propagation, `_event_loop_lag_monitor` (>250ms stall warning), HTTP/DB timing telemetry, and fail-closed `require_metrics_access` on `/api/metrics`. Degraded by **zero** external APM/alerting (no Sentry, OTel, Prometheus client, Grafana, or webhooks), non-thread-safe process-local `list.pop(0)` memory stores, `/health` reporting `"database": "ok"` without running `SELECT 1`, zero slow-query logging thresholds, dead `redact_sensitive_str()` (0 callers), PII emails + `exc.errors()` logged, and raw `str(e)` leaked in 40+ endpoints. |
| **Testing & Code Quality** | **42 / 100** | Extensive `200`-file test/benchmark inventory exists, **but** `10` `tests/test_live_*.py` target `.env` prod Supabase (`zzjxprhapptjoziwdcro`); `test_ast_event_loop_guard.py` FAILS on `main` (12 new violations + `not has_await` blindspot); `51/307` security/payment/admin/AI tests FAILED in our 21-suite run (owner vs admin drift + unit tests hitting live NVIDIA NIM API); `npx next build`/`tsc` FAILS (`TS2344`); ESLint fails (`1,014` problems); `frontend/tests/` fails (`1` fail) with 49/83 static string-matching tests & 0 React DOM tests; plus 10 unused Python packages & ~3,500 LOC dead `courses` code. |
| **Backup & Disaster Recovery** | **20 / 100** | Runtime graceful degradation exists (CSV search fallbacks, local memory fallbacks, out-of-band payment status sync), **but zero backup automation (`pg_dump`), zero PITR configuration/runbooks, zero RPO/RTO targets, active schema drift across 9 untracked prod tables (`PRODUCTION_SCHEMA_AUDIT.md`), ephemeral container SQLite fallback (`welcome_email_events.db`), and unguarded destructive `delete_all_auth_users.py` script targeting prod `.env`**. |
| **Cost Efficiency** | **55 / 100** | Smart caching & quota-saving design (CSV-first YouTube bypass + 24h Redis cache, tiered Groq waterfall + AI semaphore, Cloud Run `--min-instances 0`, Mux direct upload), offset by un-gated free/guest AI leaks (`DEFAULT_FREE_ENTITLEMENTS` `limit=None` + `/builder/ai/*`), uncached 662-folder filesystem scans in `practice.py`, `locust` + 10 unused packages bloating Docker images, duplicate PDF libs, and unoptimized `58.17 MB` frontend assets. |

---

## 1. Deployment Architecture, Workers, Shutdown & Failure Points

### 1.1 Manifest Audit
| Artifact | Status | Observed Details & Defects |
|---|---|---|
| [Dockerfile](../Dockerfile) | Present (32 lines) | Single worker `uvicorn --port ${PORT:-8080}`; non-root `appuser`; **no `HEALTHCHECK`**; `COPY data/` bundles local `data/welcome_email_events.db` because `.dockerignore` omits `*.db`/`*.sqlite*`. |
| [Dockerfile.backend](../Dockerfile.backend) | Present (39 lines) | Comment claims `# Start with gunicorn` (L38), CMD actually executes `uvicorn ... --workers 2` (L39). Split-brain with process-local `_PLAN_ENTITLEMENTS_CACHE`, `_IN_MEMORY_PERMS_CACHE`, `_reconciliation_batch_lock`, `_MOCK_*`, local `observability.py` counters, SQLite `welcome_email_events.db`, and per-worker APScheduler threads from `phonepe-pg-sdk-python`. |
| [Dockerfile.frontend](../Dockerfile.frontend) | Present (49 lines) | Multi-stage `node:20-alpine` (`output: "standalone"`), non-root `nextjs`; `RUN npm run build` (L22) **currently fails on commit `602675c` due to `TS2344`**; no `HEALTHCHECK`. |
| [deploy.sh](../deploy.sh) | Present (100 lines) | Targets Cloud Run `asia-south1`, `1Gi`/1 vCPU backend, `512Mi`/1 vCPU frontend, `min-instances 0`, `max-instances 5`, mutable `:latest` tags, placeholder `YOUR_GCP_PROJECT_ID`, and passes only 6 env vars (`omits SECRET_KEY, SUPABASE_JWT_SECRET, ENVIRONMENT, FRONTEND_URL, PHONEPE_*, MUX_*, RESEND_*, NVIDIA_API_KEY, METRICS_SECRET_KEY`). |
| `nixpacks.toml` / `Procfile` | Present | Single-worker `uvicorn`. Zero `railway.toml`, `vercel.json`, `docker-compose.yml`, `supabase/config.toml`, or `.github/workflows/*` CI/CD pipelines exist. |

### 1.2 Lifecycle, Healthchecks & Shutdown Gaps
- **`/health` False Positives ([main.py:343-380](../backend/main.py#L343-L380)):** `health_check()` only calls `get_supabase()` (which checks singleton presence without executing `SELECT 1`) and reads cached Redis memory status (`_redis_health_refresher_task`). Even if Postgres credentials fail or Postgres crashes, `/health` still reports `"database": "ok"` (`"status": "healthy"`). `/ready` unconditionally returns `{"status": "ready"}`.
- **Incomplete Graceful Shutdown ([main.py:98-102](../backend/main.py#L98-L102)):** `lifespan` cancels `_event_loop_lag_monitor` and `_redis_health_refresher_task`, but fails to close `groq_service._ai_executor`, `supabase_service.supabase_client` (`httpx.Client` sockets), `cache_service._redis_pool`, or `phonepe_service` APScheduler threads.

---

## 2. Logging, Monitoring & Observability (`backend/services/observability.py`)

- **Volatile Process-Local Metrics & Thread-Safety Bug:** `_request_latencies`, `_ai_latencies`, `_db_latencies`, `_counters`, `_db_counters`, and `_search_sources` live strictly in per-worker Python globals (`lines 10-16`), using `list.pop(0)` (`O(n)` at `lines 43,94,137`) with **no `threading.Lock`** across concurrent AnyIO worker threads. `/api/metrics` exposes JSON cleanly via `require_metrics_access` (`main.py:387-401`), not Prometheus `text/plain` format despite `.env.example` / `README` claims.
- **Zero External APM / Alerting / Slow-Query Logging:** No Sentry, OpenTelemetry, Datadog, Prometheus exporter, or Slack/email alert webhooks exist anywhere in frontend or backend. `ObservableHTTPTransport` times every DB HTTP call (`supabase_service.py:24-66`), but emits zero slow-query warning logs above latency thresholds.
- **PII & Secret Exposure Risk in Logs:** `redact_sensitive_str()` (`observability.py:25-29`) has **zero runtime callers**. Router handlers log raw user emails (`auth.py:75`, `support.py:83`, `email_service.py:81-94`), `main.py:260` logs raw Pydantic `exc.errors()`, and 40+ services leak `str(e)` details to HTTP clients.

---

## 3. Testing, Dependencies & Code Quality Baseline (Observed `602675c`)

### 3.1 Runtime Verification Summary on `602675c`
| Suite / Check | Exact Result Observed | Primary Failures / Root Causes |
|---|---|---|
| **`backend/tests` (`pytest backend/tests -q`, `9` files)** | **137 passed, 7 warnings** (23.64s) | Enterprise resume deterministic engines & service mocks pass. |
| **Security/Auth/Payment/AI Subset (`21` files in `tests/`)** | **256 passed, 51 failed, 22 warnings** (431.71s) | • `test_ast_event_loop_guard.py` (**1 fail**): 12 sync `.execute()` inside `async def` (`moods.py` x3, `tasks.py` x9).<br>• `test_admin_plans_pricing_phase2.py` (**11 fails**) & `test_admin_payments_dashboard_phase6.py` (**9 fails**): RBAC restricted routes to `'owner'` (`403` vs expected `'admin'` role).<br>• `test_coupons_promotions_phase4.py` (**14 fails**) & `test_payment_integrity_failure_recovery_phase5.py` (**4 fails**): `401`/`404` unmocked auth/ownership drifts.<br>• `test_groq_timeout_and_fallback.py` (**3 fails**) & `test_sys07_ai_error_handling.py` (**1 fail**): `.env` sets `NVIDIA_API_KEY`, causing mocked-Groq failure tests to call LIVE NVIDIA NIM API (`200 == 502`).<br>• `test_sys06_resume_ai_scoring.py` (**5 fails**) & `test_ai_quota_persistence.py` (**3 fails**): `401` / Pydantic `MagicMock` / quota mismatches. |
| **Remaining Non-Live Root Suites (`57` files in `tests/`, 25s cap/file)** | **580 passed, 87 failed, 3 timed-out files** | `54` files completed (`23` suites had failures, led by `test_course_system_foundation.py` 17 fails, `test_skillbits_admin_mgmt.py` 15 fails, `test_skillbits_foundation.py` 10 fails, `test_skillbits_mux_pipeline.py` 7 fails, `test_caching_extensions.py` 7 fails). `3` files exceeded the 25s per-file cap (`test_events_system.py`, `test_failure_path_resilience.py`, `test_p0_event_loop_concurrency.py`). Total across `84` completed non-live Python suites: **973 passed, 138 failed**. |
| **Frontend Unit (`cd frontend ; npm test`)** | **800 passed, 1 failed** (204 suites) | Failed: `tests/ai-mentor-personalization.test.ts:51` (`PersonalizationDrawer` missing from `app/ai-mentor/page.tsx`). `49/83` suites are static `readFileSync` substring checks; `0` render React DOM components. |
| **Frontend Lint (`cd frontend ; npm run lint`)** | **1,014 problems (532 errors, 482 warnings)** | `433` `no-unused-vars`, `379` `no-explicit-any`, `101` `react-hooks/set-state-in-effect`, `32` `exhaustive-deps`, `14` `no-img-element`, `14` `prefer-const`, `12` `no-unescaped-entities`. |
| **Frontend Build / Typecheck (`tsc --noEmit` & `next build --webpack`)** | **FAILED (`TS2344`)** | Exported non-Next symbols `sampleResumeData`/`blankResumeData` in `app/career/resume-builder/page.tsx`. |
| **Manifests & Advisories (`pip check`, `pip_audit`, `npm audit`)** | **BROKEN DEPS + 161 Total Advisories** | `pip check` fails (`locust 2.46.4` vs `requests 2.31.0`); `pip_audit`: **144** vulns in 15 pkgs; `npm audit`: **17** vulns (`2` critical, `8` high, `7` moderate). |

> **Live Test Hazard:** `10` files matching `tests/test_live_*.py` load `.env` directly and create/delete rows/users/storage against live Supabase (`zzjxprhapptjoziwdcro`) with zero non-prod safety guard, and were therefore intentionally excluded from automated execution.

---

## 4. Backup & Disaster Recovery

- **Zero Backup / Restore Automation:** Repo contains **0** `pg_dump` jobs, PITR verification scripts, backup encryption docs, or RPO/RTO targets.
- **Current Supabase Plan Risk:** User's Supabase Studio screenshot (`media_1796576482125_4ee90a7f.jpg`) displays **FREE tier** (`500 MB` DB, auto-pause on inactivity, **0 automated backups**, **0 PITR** -> **RPO = total unrecovered delta / 24h+**, **RTO = unknown manual rebuild**).
- **Schema Drift & Destructive Script Hazard:** `PRODUCTION_SCHEMA_AUDIT.md:660-710` warns 9 live tables are missing from `supabase/migrations/`; `backend/scripts/delete_all_auth_users.py:11-30` lacks `--confirm` or prod environment guards; `welcome_email_events.db` relies on ephemeral container disk.

---

## 5. Cost & Scalability Model in INR (`1 USD = ₹93.00 INR`)

*Disclaimer: Current infrastructure tier assumptions (`Supabase Free`, `Upstash Free`, `Vercel Hobby/Starter`, single-instance backend) are derived from `.env.example`, `deploy.sh`, and user screenshots; figures below are **estimated monthly cloud costs** based on published vendor list prices (assuming fixed-rate current AI limits once Free-tier `limit=None` bypasses are patched, ~10–15% active paid conversion at scale, and excluding GST).*

### 5.1 Current Codebase Baseline Cost vs Production-Ready Target Cost
- **Current Unfixed App Running Today (Dev / Free Tiers):** **₹0 – ₹500 / mo** fixed infra (Supabase Free ₹0 + Upstash Free ₹0 + Hobby/Free frontend + ~₹465 Railway/Cloud Run starter), **HOWEVER** vulnerable to unbudgeted Groq/YouTube variable burn (**₹54,000–₹2,25,000/mo** risk if exploited via uncapped Free/Guest endpoints).

### 5.2 Projected Monthly Cost Across Student Scale Tiers (Post-Remediation Fixed Limits)

| Scale Tier | Recommended Infra Stack | Infra + Email + Media (INR/mo) | Est. AI LLM Spend (Groq, Fixed Quotas) | Total Est. Monthly Cost (INR) |
|---|---|---:|---:|---:|
| **500 Registered Users** *(~50–100 DAU)* | Supabase **Pro** ($25 = ₹2,325 — required for daily backups/commercial SLA) + Railway/Cloud Run 1× 1GB (₹930) + Upstash Pay-as-you-go (₹200) + Resend Free (₹0) + Vercel Pro ($20 = ₹1,860 commercial license) | **₹5,315** | **₹450 – ₹1,200** | **₹5,765 – ₹6,515** |
| **1,000 Registered Users** *(~150–250 DAU)* | Supabase Pro (₹2,325) + Backend 2× 1GB (₹1,860) + Upstash Fixed/PAYG (₹465) + Mux Starter (₹300) + Vercel Pro (₹1,860) + Sentry Team/Free (₹0) | **₹6,810** | **₹1,000 – ₹2,500** | **₹7,810 – ₹9,310** |
| **5,000 Registered Users** *(~500–800 DAU)* | Supabase Pro + **PITR ($100) + Small Compute ($15)** (~₹13,020) + Backend Autoscaling 2–4× 1GB (₹4,200) + Upstash $10 (₹930) + Resend Pro ($20 = ₹1,860) + Mux delivery (~₹1,500) + Vercel Pro + edge bandwidth (~₹2,800) | **₹24,310** | **₹5,000 – ₹12,500** | **₹29,310 – ₹36,810** |
| **10,000 Registered Users** *(~1,200–1,800 DAU)* | Supabase Pro + PITR + **Medium Compute ($60)** (~₹17,205) + Backend 3–6× workers (₹7,500) + Upstash Pro (~₹2,325) + Resend Pro (₹1,860) + Mux (~₹3,500) + Vercel Pro (~₹3,720) | **₹36,110** | **₹10,000 – ₹24,000** | **₹46,110 – ₹60,110** |
| **500 Daily Active Users (DAU)** *(Steady daily usage)* | Same minimum reliable tier as ~3,000–5,000 registered users with PITR + dedicated Upstash + 2 backend instances (without PITR, drops by ₹9,300 at risk of 24h data loss) | **₹20,500 – ₹24,300** *(₹11.2k–15k without PITR)* | **₹4,500 – ₹9,500** | **₹25,000 – ₹33,800** |
| **500 Concurrently Active Students** *(Simultaneous live load)* | Requires async DB refactor + Supabase Pro **Small/Medium Compute** + PgBouncer pooling + PITR (₹17,205) + **4–6 backend instances** (4–8 vCPU total, `₹10,000–₹15,000`) + Upstash Pro high-throughput Redis (₹2,790) + Vercel Pro (₹3,720) + Groq paid Tier RPM increase (~₹12,000–₹35,000/mo depending on AI concurrency) | **₹33,700 – ₹38,700** | **₹12,000 – ₹35,000+** | **₹45,700 – ₹73,700+** |
| **1,000 Concurrently Active Students** *(Peak exam/campus burst)* | Supabase Pro **Large Compute ($110)** + PITR (~₹21,855) + **8–12 autoscaled backend instances** (`₹20,000–₹28,000`) + Redis Enterprise/Upstash Pro (~₹4,650) + Dedicated CDN/Vercel bandwidth + Resend Pro (₹1,860–₹4,650) + Multi-region/tiered AI queue | **₹50,200 – ₹61,000** | **₹25,000 – ₹65,000+** | **₹75,200 – ₹1,26,000+** |

> **Break-Even Unit Economics Takeaway:** At **₹99/month gross** (~₹82 net after 18% GST & ~2% PhonePe fee) and average normal AI cost of **₹14–₹22/Pro user**, just **~450 paying Pro subscribers** cover a full **₹30,000/mo** production Supabase Pro + PITR + Cloud Run + Upstash stack (assuming free-tier AI quotas are capped immediately!). Without fixing the `limit=None` guest/free AI bypass, **even 500–1,000 paying users will not offset unbudgeted free-tier Groq losses**.
