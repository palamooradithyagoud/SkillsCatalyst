# Backend & AI Architecture Audit — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Scope Inspected:** `backend/main.py`, `backend/config.py`, `backend/requirements.txt`, `dependencies/*.py`, `models/*.py`, all `20` active routers (`+2` disabled course routers), all `services/**/*.py` (`161` Python files, `59,095` LOC), plus isolated FastAPI runtime concurrency & fault-injection runs (`tests/task-33222`).

---

## Executive Summary & Category Percentage Scores

### Backend Engineering Scores
| Backend Category | Score | Observed Evidence & Rationale |
|---|---:|---|
| **Backend Architecture** | **54 / 100** | Clean domain folders (`routers/`, `services/`, `models/`, `dependencies/`), structured observability middleware, and good deterministic engines (`resume_scoring`, `question_bank`). Severely eroded by 1,250–1,935 line God routers/services mixing HTTP, PostgREST SQL, scraping, and file I/O (`resume.py` 1,656 LOC, `admin.py` 1,647 LOC, `ai_mentor.py` 1,507 LOC, `profile.py` 1,251 LOC); duplicate resume review pipelines (`/ai-mentor/review-resume` vs `/resume/analyze`); two disconnected roadmap engines (`ai_mentor` vs `learning`); disabled `courses` dead code (~3,500+ LOC); and stubbed `dashboard.py` metrics. |
| **Reliability** | **48 / 100** | Solid webhook signature validation, idempotent welcome emails (`welcome_email_store.py`), Lua AI quota reservation/refund on `/chat`, and GET connect retry (`ObservableHTTPTransport`). Degraded by synchronous `.execute()`/`chat_with_groq()` blocking inside `async def` handlers (`test_ast_event_loop_guard.py` failing on `tasks.py` + `moods.py` + `not has_await` blindspot in `resume.py`, `subscriptions.py`, `skillbits_service.py`, `support.py`), dead try/catch preventing resume AI quota refunds (`resume_ai_evaluator.py:315-339`), unvalidated external HTML scrapers (`profile.py:260-396`), and unhandled DB timeout `500`s (`tasks.py`). |
| **Performance** | **46 / 100** | Redis caching shields repeated reads (`events`, `tech_news`, `subscriptions`, `permissions`), and `dashboard.py`/`profile.py` batch reads in bounded executors. Heavily bottled up by event-loop blocking I/O (including ReportLab PDF & PyMuPDF CPU work in `async def`), per-request `profiles.role` + `payment_transactions` auth/subscription queries, unbounded full-table scans (`admin.py:183`, `notification_service.py`, `event_service.py`), O(N×5) sequential bulk notification loops, 16–22 DB queries per `/ai-mentor/chat` turn, and uncached `DATA_DIR.iterdir()` over 662 company folders per hit (`practice.py:74-94`). |
| **Scalability** | **42 / 100** | Distributed Redis Lua counters & sliding-window helpers exist, **but** multi-worker `--workers 2` (`Dockerfile.backend:39`) and multi-instance Cloud Run break due to process-local `_PLAN_ENTITLEMENTS_CACHE`, `_IN_MEMORY_PERMS_CACHE`, `_reconciliation_batch_lock`, `_MOCK_DOCUMENTS`/`_MOCK_OPTIMIZATION_SESSIONS`, `observability.py` counters, local SQLite email fallback (`welcome_email_events.db`), and non-atomic `InMemoryRateLimiter` / `RedisRateLimiter` split-brain. Single `httpx.Client(max_connections=50)` caps connection fan-out per worker; single-worker throughput saturates near ~147–155 RPS even on 15ms mocked DB RTT. |
| **Maintainability** | **50 / 100** | Strong Pydantic DTO schemas (`models/subscription.py`, `payment.py`, `course.py`), comprehensive docstrings, and clear test helpers. Hurt by 1,000+ LOC monoliths, `10` unused dependencies in `backend/requirements.txt` (plus broken `locust`/`requests` version conflict), hardcoded personal owner/support contact fallbacks (`config.py:43-45`, `support.py:14-24`), and ~3,500 lines of disabled Course CMS modules still tracked in the package. |

### AI Systems Scores
| AI Category | Score | Observed Evidence & Rationale |
|---|---:|---|
| **AI Reliability** | **52 / 100** | Tiered 6-model Groq cascade + NVIDIA NIM fallback + dedicated `_ai_executor` + `asyncio.Semaphore(6)` watchdog ([groq_service.py](../backend/services/groq_service.py#L80-L240)). Degraded by zero cross-request circuit breakers, mismatched budgets (25.5s coroutine ceiling raises `503` while underlying worker thread & semaphore stay held up to ~61s across NVIDIA + Groq cascades), dead quota exception refund on resume review (`resume_ai_evaluator.py:315-339`), and unvalidated JSON parsing in `roadmap_service.py:116`. |
| **AI Security** | **38 / 100** | `context_sanitizer.py` escapes XML/injection tokens well and `approval_service.py` enforces Redis `SETNX` + HMAC on `<task_proposals>`. Compromised by unescaped prompt interpolations in `personalization_service.py:939-952` and `smart_planner.py:465-492`, uncapped prompt inputs on `ResumeReviewRequest` / `/builder/ai/*` / `/learning/roadmap`, `javascript:` Markdown XSS link rendering in `ai-mentor/page.tsx:124`, and unsigned legacy `guest_` forgery. |
| **AI Scalability** | **40 / 100** | Process-local `Semaphore(6)` isolates AI threads from FastAPI's AnyIO pool (`run_bounded_ai_call`), **but** scales linearly with workers (`6 * N` workers with no shared global concurrency cap), `/resume/builder/ai/*` (`resume_ai_writer_service.py:183,245,298`) calls sync `chat_with_groq()` directly on the event loop bypassing semaphores altogether, and `nvidia_service.py:97` allocates a fresh `httpx.Client` per call. |
| **AI Cost-Efficiency** | **32 / 100** | Pre-LLM regex off-topic gate (`ai_mentor.py:159-172`) & history trim (`4,000` chars) help, **but** `DEFAULT_FREE_ENTITLEMENTS` sets `limit=None` on `AI_MENTOR` & `ROADMAPS` (`models/subscription.py:183-184`), guests skip quota checks entirely (`subscription_service.py:347-348`), `/builder/ai/*` & `/ai-mentor/roadmaps` have **zero quotas or rate limits**, `max_tokens=8192` (Groq) / `16384` (NVIDIA) are overly generous defaults, mentor injects ~5,500–6,500 tokens per single chat turn, and no global spend cap exists. |

---

## 1. Async Event-Loop Blocking & Concurrency Bottlenecks

Because `uvicorn` runs one asyncio event loop per worker, executing synchronous `httpx`/Supabase/Groq/Resend/PDF I/O inside `async def` stalls every concurrent client on that process:

| Router / Service | Affected Lines | Blocking Calls Executed Directly on Async Event Loop |
|---|---|---|
| `backend/routers/tasks.py` | `39, 134, 198, 262, 326, 430, 466, 526, 587` | All 9 routes are `async def` executing `sb.from_("tasks" \| "task_subtasks")...execute()` sync (**failed** `test_ast_event_loop_guard.py`). |
| `backend/routers/moods.py` | `40, 114, 169` | All 3 routes are `async def` executing `sb.from_("user_daily_mood_logs")...execute()` sync (**failed** `test_ast_event_loop_guard.py`). |
| `backend/routers/subscriptions.py` | `62-73` | `async def phonepe_webhook` invokes sync `PaymentService.process_webhook()` (multiple DB queries + PhonePe SDK) directly on loop. |
| `backend/routers/resume.py` | `336, 443-836, 843-1655` | `extract_resume`, `_execute_resume_analysis_pipeline`, `series*`, `builder/documents*`, `/builder/optimize/*`, `/builder/export/*` run sync Supabase, PyMuPDF/DOCX CPU extraction, and ReportLab PDF generation inside `async def`; `/builder/ai/*` (`lines 1455-1508`) runs **synchronous `chat_with_groq()`** on the event loop! |
| `backend/routers/learning.py` | `307-337` | `async def generate_skill_roadmap` calls sync `sb.table("roadmap_progress")...execute()` at line `321`. |
| `backend/routers/ai_mentor.py` | `456, 736, 761, 1034-1043` | `review_resume` runs sync `get_ai_mentor_usage()` + `sb.table("resume_scores")` query before `to_thread`; both `/chat` & `/review-resume` invoke synchronous Redis `eval()` (`reserve/commit/release_ai_mentor_slot`) on the event loop. |
| `backend/routers/practice.py` | `89, 107, 126-156` | `async def list_companies` / `get_company_questions` synchronously scan `662` filesystem dirs (`DATA_DIR.iterdir()`), read CSVs, and call sync DB entitlements. |
| `backend/routers/support.py` | `73-175` | `async def submit_support_ticket` executes two sequential synchronous `send_email()` (`resend.Emails.send`) HTTP calls on the loop. |
| `backend/services/skillbits_service.py` | `748, 794, 894` | `request_direct_upload`, `sync_video_status`, `process_mux_webhook` execute sync `.execute()` inside `async def`. |
| `backend/services/admin` uploaders | `event_service.py:601`, `scholarship_service.py:505`, `tech_news_service.py:823,874`, `certificate_service.py:226` | Sync Supabase Storage uploads (`sb.storage...upload`) called inside `async def` handlers (`admin.py:548,696,800,932,1178`). |

> **AST Guard Blindspot ([test_ast_event_loop_guard.py](../tests/test_ast_event_loop_guard.py#L58)):** Only flags `async def` functions lacking **any** `await` keyword (`if blocking_calls and not has_await:`), allowing mixed functions (`resume.py`, `learning.py:321`, `subscriptions.py:62`, `support.py`, `skillbits_service.py`) to pass silently while still blocking the loop.

---

## 2. Backend Bottlenecks, Separation of Concerns & Dead Code

1. **Per-Request Synchronous Middleware & Role DB Amplification:**
   - [main.py](../backend/main.py#L204) dispatches `get_optional_user_id` via `asyncio.to_thread` on **every** HTTP request (`/health`, public assets, APIs).
   - `require_authenticated_user` ([auth_service.py:312-319](../backend/services/auth_service.py#L312-L319)) triggers sync `profiles.role` (`line 81`) when `app_metadata.role` is absent plus `admin_permissions` queries, while free-tier cache misses trigger `payment_transactions` reconciliation lookups (`subscription_service.py:211`).
2. **Oversized God Routers & Duplicate Pipelines:**
   - Logic & raw `.from_()` SQL live inside routes (`resume.py` 1,656 LOC, `admin.py` 1,647 LOC, `ai_mentor.py` 1,507 LOC, `profile.py` 1,251 LOC, `tasks.py` 617 LOC).
   - Resume scoring is duplicated across `POST /api/ai-mentor/review-resume` (`ai_mentor.py:721`) and `POST /api/resume/analyze` (`resume.py:443`).
   - Roadmaps are split between rule-based `ai_mentor.py:1303` and Groq-powered `learning.py:306`, while `dashboard.py:470-476` hardcodes `{"has_active_roadmap": False}`.
   - Dormant Courses subsystem (~3,500+ LOC: `courses.py`, `admin_courses.py`, `course_service.py` 1,935 LOC, etc.) is commented out in `main.py:325-326`, while `certificates.router` (`main.py:327`) remains active.
3. **Unbounded Scans & Broadcast Loops:**
   - `notification_service.py:310-346,491-650` loads entire `profiles`/`user_progress` tables and issues 4–5 serial PostgREST + Web Push calls per recipient (`~2,500` serial HTTP calls per 500 students). `admin.py:183`, `event_service.py`, `scholarship_service.py`, `tech_news_service.py` download full tables into Python before pagination.
4. **Inconsistent Validation & Raw Error Exposure:**
   - `main.py:254-270` exposes raw `exc.errors()` in `422` responses; 40+ service/router handlers (`moods.py`, `resume.py`, `progress_service.py`, `playlist_service.py`, `skillbits_service.py`, `scholarship_service.py`, `tech_news_service.py`) reflect `str(e)` strings to callers.
   - Startup check ([config.py:106-158](../backend/config.py#L106-L158)) aborts boot only on bad `SECRET_KEY` — missing `SUPABASE_SERVICE_KEY`, `GROQ_API_KEY`, or PhonePe credentials only log warnings.

---

## 3. AI Endpoints, Failure Bugs & Monthly Cost Model (INR)

### 3.1 AI Bugs Verified
1. **Free/Guest Unlimited AI Exploit:** `DEFAULT_FREE_ENTITLEMENTS` ([subscription.py:183-184](../backend/models/subscription.py#L183-L184)) sets `limit=None` on `ai_mentor` & `roadmaps`. Combined with `subscription_service.py:347-348` guest bypass & `/builder/ai/*` having zero entitlement/quota/rate checks (`resume.py:1454-1508`), free users & bots can burn Groq/NVIDIA credits infinitely. Runtime Test F2a verified `/api/ai-mentor/chat` bypassed Redis fail-closed `503` protection completely (`HTTP 200`).
2. **Resume Review Quota Leak (`resume_ai_evaluator.py:315-339`):** Internally catches all `AIProviderError`/timeout exceptions and returns `evaluation_status="AI_TIMEOUT"|"AI_PROVIDER_ERROR"`; therefore `/ai-mentor/review-resume` and `/resume/analyze` never enter their `except` refund blocks and erroneously call `commit_ai_mentor_reservation()`.
3. **Prompt Injection & Uncapped Input Sizes:** `personalization_service.py:939-952` & `smart_planner.py:465-492` insert raw profile goals & task titles into XML system prompt tags without `sanitize_text()`. `ResumeReviewRequest`, `Improve*Request`, and `RoadmapRequest.skill` omit prompt character length caps (`MAX_PROMPT_LENGTH=3000` only covers `MentorChatRequest`).
4. **Timeout Hold Mismatch:** A requested NVIDIA model failing (`18s`) + Groq fallback chain (`25s`) + cross-provider NVIDIA retry (`18s`) can occupy a bounded AI thread/semaphore slot for up to `~61s`, while `run_bounded_ai_call` cancels the HTTP caller with `503` at `25.5s` without refunding `/chat` quota on hard deadlines (`ai_mentor.py:596,684`).

### 3.2 AI Cost Projections in INR (`1 USD = ₹93.00`)
*Basis: Code-verified prompt sizes (~5,500–6,500 input tokens on Mentor `/chat` including 199-line `TASK_INTEGRATION_SYSTEM_INSTRUCTIONS` + 40 tasks + personalization + `4,000`-char history; ~3,500 tokens on standard 2-page Resume Review; `max_tokens=8192` Groq / `16384` NVIDIA). Pricing assumptions: Groq `openai/gpt-oss-120b` = ₹30.69 in / ₹66.03 out per 1M tokens (`$0.33/$0.71`), `llama-3.3-70b-versatile` = ₹54.87 in / ₹73.47 out per 1M (`$0.59/$0.79`). Subscription net revenue: ₹99/mo MRP (~₹82 ex-GST & gateway fee).*

| Scenario | Monthly Usage Profile | Monthly Cost / User (`gpt-oss-120b`) | Monthly Cost / User (`llama-3.3-70b`) | Unit Margin Impact (vs ₹99 Pro) |
|---|---|---:|---:|---|
| **Normal Pro Student** | 60 chats + 4 resume reviews + 15 builder AI edits + 3 roadmaps | **₹14.05** | **₹22.37** | **Healthy** (~17–27% of net ₹82) |
| **Heavy Pro Power User** | 500 chats + 20 resume reviews + 100 builder AI edits (`FULL` has `limit=None`) | **₹112.30** | **₹185.90** | **Negative Margin** (1.37x–2.27x net revenue!) |
| **Uncapped Free / Guest Abuse (10,000 MAUs @ 30 calls/mo)** | Current `limit=None` default on guests + free `ai_mentor`/`roadmaps` | **~₹54,000 / mo** (`₹6.48L/yr` platform-wide) | **~₹87,000 / mo** | **Severe Burn** until numeric caps + signed guests enforced |
| **Unprotected `/builder/ai` Script Attack (10k req/day)** | Un-rate-limited `/builder/ai/*` or uncapped 50k-tok resume payloads | **Up to ₹7,500 / day** | **Up to ₹12,000+ / day** | Requires immediate rate limits, prompt caps, and Redis daily budget |

---

## 4. Complete 22-Feature Inventory Audit (Frontend + Backend Integrated Status)

| # | Feature | Overall Status | Evidence & Critical Gaps |
|---:|---|---|---|
| 1 | **Dashboard** | **Partially Implemented / Stubbed** | Real playlists, tasks, moods, SkillBits & coding aggregates (`dashboard.py:400-578`). Stubs active roadmap (`has_active_roadmap: False`), `interviewReadiness` (`isLocked: True`), and weekly progress/chart arrays (`0`). |
| 2 | **Authentication** | **Partially Implemented** | Supabase Auth + local HS256/JWKS verification + idempotent `/welcome-email`. Weaknesses: client `auth.tsx:328` calls `getUser()` on mount; backend accepts unsigned `guest_` strings & `"anon"` JWT `aud`; hardcoded owner fallback PII in `config.py`. |
| 3 | **Learning Roadmaps** | **Partially Implemented / Fragmented** | Client displays rich UI roadmaps (`ROADMAP_CARDS` + `UnitStudioLearnView`). Backend splits deterministic `ai_mentor.py` vs stateless Groq `learning.py` roadmaps (guest bypass `limit=None`); `roadmap_progress` lacks write endpoints & `dashboard.py` ignores active roadmaps. |
| 4 | **Interactive Learning Games** | **Client-Only / Minimal** | Zero backend APIs/tables; frontend includes **2 client-only design minigames** inside UI/UX Unit 1 ([PosterHierarchyGame.tsx](../frontend/components/roadmaps/learn/PosterHierarchyGame.tsx), `SquintQuizGame.tsx`) without persistence or platform-wide game library. |
| 5 | **SkillBits** | **Implemented** | End-to-end Mux upload, webhook verification, infinite feed (`skillbits/page.tsx`), and progress sync (`routers/skillbits.py`). Bug: `skillbits_service.py` executes sync DB inside `async def`. |
| 6 | **Coding Practice** | **Partially Implemented** | Company LeetCode CSV lists (`662` folders), static client DSA sheets (`StriverA2Z`, `Shradha`, `Penguin`), and normalized/legacy aptitude prep (`PlacementPrepModal`, `POST /api/practice/aptitude/attempt`). **Missing:** browser code execution/compiler claimed on Hero nav, company question solve tracking backend, and full DB RLS key protection on `aptitude_questions`. |
| 7 | **DSA Resources** | **Partially Implemented** | CSV playlists + YouTube Data API search + watch tracking (`learning/search_service.py`) + client DSA sheets. Structured `courses` CMS is disabled (`main.py:325-326`); no custom DSA editorials/visualizers. |
| 8 | **Scholarships** | **Implemented** | Simplified cards (`ScholarshipsWidget`), detail view, Admin CMS + image upload (`scholarships.py`, `scholarship_service.py`). Bugs: Python full-table pagination, missing detail-route free limit, unvalidated `application_url` `href`, public anon PostgREST `SELECT`. |
| 9 | **Events** | **Implemented** | Admin CMS + 30m Redis cache + Explore Events tab (`event_service.py`, `events.py`). Bugs: expired events served within 30m TTL, unbounded DB fetches, unsafe upload fallback, unscalable push loop. |
| 10 | **Jobs & Internships** | **Missing** | **0 `/api/jobs` or `/api/internships` backend routers or tables.** Mobile dock renders "Jobs" and "Internships" cards with `comingSoon: true` toasts ([DashboardMobileDock.tsx](../frontend/components/dashboard/DashboardMobileDock.tsx#L125-L138)); only pasted-JD resume optimization exists (`resume.py`). |
| 11 | **Career Features** | **Implemented** *(Unoptimized & Ungated)* | Rich ATS Resume Analyzer (7 engines), Resume Series versioning, DOCX/PDF export, Resume Builder, Certificates (`resume.py`, `certificates.py`). Critical gaps: `resume-builder/page.tsx` **breaks `next build` (`TS2344`)**, `/builder/*` & `/extract` lack entitlements/quotas/rate limits, ReportLab XML injection, BOLA on child IDs, broad `certificates` public RLS. |
| 12 | **AI Mentor** | **Implemented** | Multi-turn conversations, student context + tasks aggregation, Groq + NVIDIA cascade (`ai_mentor.py`). Critical gaps: guest `limit=None` exploit, prompt injection gaps in personalization/tasks XML, Markdown XSS `href`, 16–22 DB queries/turn, dead review refund handler. |
| 13 | **AI Agent** | **Partially Implemented** | Human-in-the-loop `<task_proposals>` workflow with HMAC + Redis `SETNX` execution (`approval_service.py`, `/tasks/execute`). Strictly scoped to To-Do task creation/scheduling; not a general multi-tool autonomous agent. |
| 14 | **To-Do List** | **Implemented** *(Blocking Async)* | Tasks, subtasks, metrics, `past_due` status (`tasks.py`, `app/tasks`). Bugs: all 9 `async def` handlers block the event loop; `sync_past_due_tasks()` `SECURITY DEFINER` leaves `PUBLIC` execute open; frontend hits Supabase directly (`lib/api/tasks.ts`). |
| 15 | **Student Profile** | **Implemented** | Unified 12-table RPC + coding platform sync (`profile.py`). Bugs: HackerRank hardcoded `"Connected"` stub (`lines 399-410`), fragile scrapers without handle allowlist/rate limits, 12-query browser fallback (`profile.ts:427-440`), bloated 1,983-LOC page. |
| 16 | **Progress Tracking** | **Partially Implemented / Fragmented** | Video, SkillBits, resume version & aptitude attempts persist. Broken/amplified by triple-writes (`progress.ts` + `remoteSync.ts`), missing `UNIQUE` constraints on `09_*.sql` (`42P10`), `dashboard.py` hardcoded zeros, dormant course progress tables. |
| 17 | **Streak System** | **Broken / Client-Manipulable** | Zero backend endpoints/crons mutate streaks (`dashboard.py`/`notification_service.py` only read, with missing columns in `production_migration.sql`); `frontend/lib/api/profile.ts:1739` calculates streaks **in the browser** and writes directly to `user_progress` (`3` redundant call sites), while `record_daily_login(UUID)` RPC is unrevoked (`IDOR`). |
| 18 | **Notifications** | **Implemented** *(Unscalable)* | In-app list/read/unread + VAPID Web Push (`notifications.py`, `notification_service.py`). Unusable at scale due to O(N×5) sequential DB/HTTP loops, querying non-existent `profiles` columns (`line 539`), and no scheduler running streak reminders. |
| 19 | **Premium Subscriptions** | **Implemented** | Catalog + `/me` entitlements (`subscription_service.py`, `plan_admin_service.py`). Bugs: `/pricing` shows `₹299` vs backend `₹99`, process-local entitlement cache across workers, `DEFAULT_FREE_ENTITLEMENTS` leaving `ai_mentor`/`roadmaps` `limit=None`. |
| 20 | **Payment Integration** | **Implemented** | PhonePe v2 checkout, S2S SHA/HMAC webhook, receipts, reconciliation (`payment_service.py`, `phonepe_service.py`). Critical bugs: swallows `payment_transactions` insert errors, skips DB coupon insert on free-pass `merchant_order_id`, RPC coupon over-redemption & missing per-user caps, blocking `async def phonepe_webhook`. |
| 21 | **Admin Dashboard** | **Implemented** | Granular Owner/Admin RBAC + audit logs + payments/plans/coupons/CMS (`admin.py` 1,647 LOC). Bugs: `/overview` full-table scan (`line 183`) + hardcoded `community_threads: 42` (`line 225`), process-local permission cache split across workers, recent RBAC changes broke 20 existing phase 2/6 admin unit tests. |
| 22 | **Content Management** | **Partially Active / Disabled** | Active Events/Scholarships/Tech News/SkillBits/Certificate CMS; full Course/Module/Lesson/Quiz CMS (`admin_courses.py`, `course_service.py`, `AdminCoursesCMS.tsx` 3,112 LOC) sits completely disabled (`main.py:325-326`), alongside stored SVG upload XSS risks. |
