# Frontend & UI/UX Architecture Audit — SkillsCatalyst

**Audit Baseline:** Commit `602675c` (`main`, clean working tree)  
**Scope Inspected:** All `525` `.ts`/`.tsx`/`.css` files (`169,430` LOC) across `43` Next.js App Router pages, components, hooks, libs, styles, `188` public static assets (`58.17 MB`), plus observed runtime results from `npm test`, `npm run lint`, `tsc --noEmit`, `next build`, and `npm audit`.  
**Verification Boundary:** Live browser Lighthouse Core Web Vitals (`LCP`, `INP`, `CLS`) and mobile hardware profiling were **`NOT TESTED`** (build is currently broken due to TS2344; runtime findings below come from observed CLI builds/lint/tests + source-level DOM/CSS/bundle inspection).

---

## Executive Summary & Category Percentage Scores

| Frontend & UI/UX Metric | Score | Observed Evidence & Rationale |
|---|---:|---|
| **Frontend Architecture** | **48 / 100** | Uses Next.js App Router (`16.2.12` manifest / `16.5.0` installed lockfile drift), React 19, `@tanstack/react-query`, and clean API barrel modules (`frontend/lib/api/*`). Severely undermined by `260` `"use client"` modules making almost every route (`43` pages including `/` landing) client-rendered; multi-thousand-line god components/pages (`AdminCoursesCMS` 3,112 LOC, `settings/edit` 2,746 LOC, `resume-builder` 2,664 LOC, `resume-review` 2,158 LOC); zero `next.config.ts` security headers; and 44 direct browser `supabase.from/rpc` calls bypassing FastAPI. |
| **Performance** | **42 / 100** | Route-level `dynamic()` imports protect `/practice` and SkillBits `MuxPlayer`. Offset by **`165` `backdrop-blur` usages**, synchronous giant question/component imports (`PlacementPrepModal` 2,095 LOC + 22,056 LOC static Q&A TS files; `resume-review/page.tsx` loading `pdfExportHelper`, `ResumeLivePreview`, `ResumeAnalysisResults`, `canvas-confetti` synchronously), **`41` `unoptimized` `<Image>` + `43` raw `<img` tags** serving uncompressed `0.8–1.31 MB` assets (`58.17 MB` in `public/`), `18` `setInterval` timers, continuous WebGL/Canvas RAF loops, and redundant mount API fires (`auth.getUser()`, triple `syncDailyLoginStreak()`, triple video progress writes). |
| **Responsiveness & Mobile UX** | **64 / 100** | Mobile-first grids (`grid-cols-2`, snap carousels in `CareerCards`, safe-area aware docks `DashboardMobileDock`, `ExploreDownbar`, `CareerDownbar`, `ProfileDownbar`) work well on key flows (`explore`, `tech-news`, `scholarships`, `skillbits`). Degraded by **`app/globals.css` & components lacking uniform tablet breakpoints/overflow tests**, `MobileNav` + `Sidebar` + `AppShell` hydrating both mobile & desktop chrome on every page, heavy backdrop blur jank on budget Android GPUs, and broken/coming-soon Jobs & Internships dock cards (`DashboardMobileDock.tsx:125-138`). |
| **UI Consistency & Usability** | **55 / 100** | Strong custom visual identity on SkillBits, Explore Tech News briefings, and the Landing Hero scroll experience. Fractured across inner pages: `/pricing` & SEO metadata (`pricing/page.tsx:11`) advertise **₹299 / ₹897**, conflicting with live checkout `₹99 / ₹250` (`LandingPricingModal.tsx:95-96`); `layout.tsx:120` sets `forcedTheme="dark"` despite mixed light/dark classes; duplicate marketing routes (`/privacy` & `/privacy-policy`, `/terms` & `/terms-conditions`, `/cookies` & `/cookie-policy`, `/resume-review` & `/career/resume-review`); and marketing nav promising "Interactive Compilers" & "AI Voice Mock Interviews" absent in the app. |
| **Accessibility** | **45 / 100** | Good `aria-*` adoption (`772` occurrences) and `MiniFlameMascot` `role="img"`, **but `293` `outline-none` / `focus:outline-none` rules vs only `62` `focus-visible:` rings** severely break keyboard navigation visibility; **only `25` of `311` `.tsx` files honor `useReducedMotion`** (vs `114` Framer Motion & `75` GSAP imports and `2` reduced-motion CSS rules in `globals.css`); `<div onClick>` interactive cards without keyboard handlers (`CareerCards.tsx:46,82`); and zero React DOM accessibility runtime tests. |
| **Maintainability** | **38 / 100** | **`npx next build` & `tsc --noEmit` FAIL (`TS2344`)** on commit `602675c`; **`npm run lint` FAILS with `1,014` problems (`532` errors, `482` warnings)**; **`npm test` FAILS (`1` failed: `ai-mentor-personalization.test.ts:51`)**; `83` `.test.ts` unit tests contain **zero React/DOM component tests** (`49` are static substring checks); **`339` manual `: any`/`as any`** annotations (`379` lint `no-explicit-any`); **`101` `react-hooks/set-state-in-effect`** errors; `2,748` + `1,606` LOC sprawling CSS files; and dormant `/courses` UI code (`AdminCoursesCMS.tsx` 3,112 LOC, `lib/api/courses.ts` 720 LOC). |
| **Optimization** | **44 / 100** | `next.config.ts:6-14` enables `optimizePackageImports` for 5 libraries & `/practice` splits heavy DSA sheets via `dynamic()`. Negated by zero Next.js Image domain optimization for external/uploaded content (`remotePatterns` only whitelists YouTube/Google avatars -> `41` `unoptimized` usages), huge un-split client state files (`striverA2ZSheetData.ts` 7,474 LOC, `verbalAbilityQuestions.ts` 8,516 LOC, `logicalReasoningQuestions.ts` 6,066 LOC), duplicate PDF generators (`jspdf` + `html2canvas-pro` + `html-to-image` + server ReportLab), and unoptimized `1.31 MB` raster assets. |

---

## 1. Observed Build, TypeScript, ESLint & Test Health (`602675c`)

| Check | Exact Observed Result on `602675c` |
|---|---|
| **`cd frontend ; npx tsc --noEmit`** | **FAILED** — `.next/types/app/career/resume-builder/page.ts(14,13): error TS2344: Type 'OmitWithTag<...>' does not satisfy the constraint ... Property 'sampleResumeData' is incompatible with index signature.` Caused by `export const sampleResumeData` & `export const blankResumeData` in [resume-builder/page.tsx](../frontend/app/career/resume-builder/page.tsx#L66). |
| **`cd frontend ; npx next build --webpack`** | **FAILED** — Compiled bundles, then aborted at `"Failed to type check."` (`TS2344`). Production container builds (`Dockerfile.frontend:22`) **currently cannot build cleanly from `main`**. |
| **`cd frontend ; npm run lint`** | **FAILED (Exit 1)** — **`1,014` problems (`532` errors, `482` warnings)** across codebase:<br>• `@typescript-eslint/no-unused-vars`: `433`<br>• `@typescript-eslint/no-explicit-any`: `379`<br>• `react-hooks/set-state-in-effect`: `101` (cascading synchronous `setState` in `useEffect`)<br>• `react-hooks/exhaustive-deps`: `32`<br>• `@next/next/no-img-element`: `14` | `prefer-const`: `14` | `react/no-unescaped-entities`: `12`<br>• `react-hooks/refs`: `9` | `react-hooks/purity`: `6` | `react-hooks/preserve-manual-memoization`: `3`<br>• Others (`no-unsafe-declaration-merging`, `no-this-alias`, `immutability`, `use-memo`, `jsx-a11y/role-supports-aria-props`, etc.): `10` |
| **`cd frontend ; npm test`** | **FAILED** — `801` tests across `204` suites: **`800 passed, 1 failed`** (`tests/ai-mentor-personalization.test.ts:51` asserting `'PersonalizationDrawer'` import removed from `app/ai-mentor/page.tsx`). Note: `49/83` test files use `fs.readFileSync` substring checks; `0` render React components with `@testing-library/react` or `jsdom`. |
| **Package Lock Drift (`frontend/`)** | `package.json` & `package-lock.json` specify `next: 16.2.12`, while installed `node_modules/next/package.json` on disk is `16.5.0`. `npm audit` reports **`17 vulnerabilities (2 critical, 8 high, 7 moderate)`**. |

---

## 2. Frontend Architecture, Re-Rendering, Memory Leaks & API Handling

### 2.1 Structural Bottlenecks & Over-Reliance on `"use client"`
- **`260` `"use client"` modules across `525` files** (`169,430` LOC): Nearly all routes—including the public landing page ([app/page.tsx](../frontend/app/page.tsx#L1))—are client components wrapped globally in `ThemeProvider` -> `QueryProvider` -> `TransitionProvider` -> `AuthProvider` -> `AppShell` ([app/layout.tsx](../frontend/app/layout.tsx#L120-L128)).
- **`AppShell` Global Shell Hydration ([AppShell.tsx](../frontend/components/AppShell.tsx#L13-L118)):** Always instantiates `NotificationProvider` & `PricingModalProvider`, and on student pages renders fixed ambient blur orbs, `TopNavbar`, `MobileNav` (containing `DashboardMobileDock`, `CareerDownbar`, `ProfileDownbar`, `NotificationPanel`), AND `Sidebar` simultaneously in DOM (switching visibility via CSS `hidden md:flex` / `md:hidden`).
- **Oversized Component Monoliths (`>1,000` LOC each):**
  - `AdminCoursesCMS.tsx` (**3,112** LOC — dormant disabled feature!), `settings/edit/page.tsx` (**2,746**), `career/resume-builder/page.tsx` (**2,664**), `career/resume-review/page.tsx` (**2,158**), `PlacementPrepModal.tsx` (**2,095**), `lib/api/profile.ts` (**2,071**), `profile/page.tsx` (**1,983**), `ResumeLivePreview.tsx` (**1,650**), `ResumeAnalysisResults.tsx` (**1,263**), `AdminTechNewsCMS.tsx` (**1,263**), `ai-mentor/page.tsx` (**1,262**), `ai-chat-input.tsx` (**1,248**), `lib/api/career.ts` (**1,222**).

### 2.2 Re-Renders, State Sync Bugs & Event Listener Leaks
- **Confirmed Memory Leak in `/career` ([career/page.tsx](../frontend/app/career/page.tsx#L61-L65)):** Registers `window.addEventListener("popstate", () => handlePrepParam())` and passes a **different anonymous arrow closure** to `removeEventListener("popstate", () => handlePrepParam())` on cleanup, permanently leaking a window listener on every route unmount.
- **`101` `react-hooks/set-state-in-effect` Errors:** ESLint caught 101 synchronous `setState` calls inside `useEffect` (e.g., [admin/page.tsx:101](../frontend/app/admin/page.tsx#L101), [skillbits/page.tsx:74-88](../frontend/app/skillbits/page.tsx#L74-L88)) causing redundant double-renders on navigation.
- **Unbounded/Duplicate API & Auth Fires:**
  - `AuthProvider` ([auth.tsx:319-332](../frontend/lib/auth.tsx#L319-L332)) performs `getSession()` **plus** remote `supabase.auth.getUser()` on mount, then triggers `syncUserToSupabase` calling `sendWelcomeEmail` + direct `user_academic_profile` + `user_coding_profiles` upserts + `syncDailyLoginStreak` (`line 160`) — while `login/page.tsx:415` and `dashboard/page.tsx:63` ALSO fire `syncDailyLoginStreak()`.
  - `apiFetch` ([client.ts:118-148](../frontend/lib/api/client.ts#L118-L148)) implements clean single-flight `attemptSessionRefresh()` on `401`, **but lacks any `AbortController` / request timeout**, causing slow backend requests to leave client UI promises hanging indefinitely unless browser sockets reset.
  - Video watch sync (`frontend/lib/api/progress.ts:16-99` & `remoteSync.ts:75-148`) issues parallel FastAPI **plus** direct browser PostgREST `video_progress` & `learning_progress` updates; `profile.ts:427-440` fires `12` direct queries even alongside `/api/profile` RPC.

---

## 3. Bundle Weight, Media Assets & Core Web Vitals Risk (`LCP`, `INP`, `CLS`)

1. **`58.17 MB` Unoptimized Public Media (`frontend/public/`, 188 files):**
   - Individual hero/card PNG/JPGs reach **`1.31 MB`** (`hacker_house_goa.jpg`), **`0.96 MB`** (`analytics_hero.png`), **`0.91 MB`** (`learning_progress_3d.png`), **`0.90 MB`** (`mock_legacy.png`), and **`0.80 MB`** (`penguin_mascot_transparent.png`).
   - Combined with **`41` `unoptimized` `<Image>` props** + **`43` raw `<img>` tags** (`next.config.ts:15-38` restricts `remotePatterns` to YouTube/Google domains only), Next.js Image Optimization (`AVIF/WebP` + responsive `srcset`) is bypassed on cards/heroes/news/scholarships.
2. **Oversized JS Chunks Without Lazy-Splitting:**
   - `/career/resume-review` statically imports PDF export libraries (`jspdf`, `html2canvas-pro`), confetti, markdown viewer, live preview (`1,650` LOC), and analysis dashboards (`1,263` LOC) with zero `dynamic()` boundaries.
   - `frontend/data/` holds **`22,056` lines** across 3 static TS question files (`verbalAbilityQuestions.ts` 8,516 LOC, `striverA2ZSheetData.ts` 7,474 LOC, `logicalReasoningQuestions.ts` 6,066 LOC). (`/practice` properly splits DSA sheets via `dynamic()`, whereas `analytics/page.tsx` embeds `ALL_PROBLEMS_MAP` inline.)
3. **Animation & Paint Overhead on Budget Mobile Devices (Target Indian Student Devices):**
   - `165` TSX `backdrop-blur` overlays + continuous Canvas/WebGL loops (`InteractiveCharacter` 1,328 LOC, `VoicePoweredOrb` OGL 496 LOC, `PenguinMountainCanvas` 812 LOC, `StoryViewer` 60fps progress bar, GSAP + Framer Motion).
   - **Expected CWV Impact (Analytical, Live Lighthouse `NOT TESTED`):** `LCP` degraded on slow 3G/4G connections due to client-rendered landing/app routes + `0.8–1.3 MB` images; `INP` pressured by hydration of monolithic client pages & continuous scroll/blur compositing; `CLS` largely mitigated via fixed aspect ratios on newer Explore/Tech News (`9:16`) cards, except un-dimensioned raw `<img>` tags without explicit width/height.

---

## 4. UI/UX Consistency, Pricing Drift & Feature Mismatches

- **Pricing Discrepancy Across Public SEO vs Checkout:** [app/pricing/page.tsx:11-13](../frontend/app/pricing/page.tsx#L11-L13) & [SkillsCatalystPricingSection.tsx:91-94](../frontend/components/pricing/SkillsCatalystPricingSection.tsx#L91-L94) display **₹299/month** and **₹897/3-month**, while live Checkout (`PricingModal`, `LandingPricingModal.tsx:95-96`, backend `subscription_plans`) sells **₹99/month** and **₹250/3-month**.
- **Broken/Unavailable Links & Stubbed Marketing Claims:**
  - Landing navbar ([SkillsCatalystDesktopHero.tsx:62-75](../frontend/components/landing/SkillsCatalystDesktopHero.tsx#L62-L75)) advertises `"Interactive Compilers"`, `"AI Mock Interviews (Voice & Coding)"`, and `"10,000+ Discord Tech Community"`, none of which operate as live backend features (`DashboardMobileDock.tsx:125-138` Jobs/Internships trigger "Coming Soon" toasts; `Courses` links/code point to `/courses` redirecting to `/roadmaps`).
- **Explore / Scholarships / Tech News Recent UI Review (`602675c`):**
  - `ScholarshipsWidget.tsx` (simplified name + deadline cards), `TechNewsWidget.tsx` (`2`-col mobile / `3–4`-col desktop grid, headline-only cards), `tech-news/[id]/page.tsx` (`9:16` cover image beside publisher/headline & unboxed Markdown body below, safe JSX formatter), and `TechNewsStoryViewer.tsx` clean portal playback match the requested simplified card layout—except `ScholarshipDetailView.tsx:113` needs safe URL scheme filtering (`http:`/`https:`).

---

## 5. SEO, Metadata & Accessibility Gaps

- **SEO:** `app/layout.tsx:22-93` defines solid root OpenGraph, Twitter cards, robots directives, and metadataBase (`skillscatalyst.in`), **but** only **1** inner route (`pricing/page.tsx`) exports custom `Metadata` — almost all other `42` routes are `"use client"` modules missing `generateMetadata`, SSR HTML content, `sitemap.ts`, or `robots.ts` files (`frontend/public` also checked — public pages depend on CSR hydration).
- **Accessibility Defects:** `293` instances of `outline-none`/`focus:outline-none` outnumber `62` `focus-visible:` utilities (`4.7:1` ratio), suppressing visible keyboard focus outlines across inputs/buttons; clickable `<div>` cards without `role="button"` / `onKeyDown` ([CareerCards.tsx:46](../frontend/components/career/CareerCards.tsx#L46)); non-reduced-motion spring animations (`Pricing`, `Hero`, `UnitStudio`) in `>85%` of motion components (`only 25` files call `useReducedMotion`); and hardcoded `forcedTheme="dark"` overriding user OS light-mode preferences.
