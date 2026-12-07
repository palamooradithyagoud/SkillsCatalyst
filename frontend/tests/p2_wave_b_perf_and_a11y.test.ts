import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { apiFetch } from "@/lib/api/client";

const FRONTEND_DIR = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

function getDirBytes(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += getDirBytes(fullPath);
    } else if (entry.isFile()) {
      total += fs.statSync(fullPath).size;
    }
  }
  return total;
}

describe("Wave B — P2-02 Frontend Performance & Memory Leaks", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("aborts hung apiFetch requests via internal AbortController timeout", async () => {
    globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        assert.ok(signal, "Expected apiFetch to pass an AbortSignal to fetch");
        if (signal.aborted) {
          reject(signal.reason || new Error("Aborted"));
          return;
        }
        signal.addEventListener("abort", () => {
          reject(signal.reason || new Error("Timed out"));
        });
      });
    }) as typeof fetch;

    await assert.rejects(
      () => apiFetch("https://api.example.com/hang", { timeoutMs: 25 }),
      /timed out/i
    );
  });

  it("forwards caller AbortSignal cancellation in apiFetch", async () => {
    const caller = new AbortController();

    globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error(String(init.signal?.reason || "caller-aborted")));
        });
      });
    }) as typeof fetch;

    setTimeout(() => caller.abort("user-cancelled"), 15);

    await assert.rejects(
      () => apiFetch("https://api.example.com/cancel", { signal: caller.signal, timeoutMs: 5000 }),
      /user-cancelled/
    );
  });

  it("registers and cleans up the exact named popstate handler in /career", () => {
    const careerSrc = readSrc("app/career/page.tsx");
    assert.ok(careerSrc.includes('window.addEventListener("popstate", onPopState)'));
    assert.ok(careerSrc.includes('window.removeEventListener("popstate", onPopState)'));
    assert.ok(!careerSrc.includes('addEventListener("popstate", () =>'));
    assert.ok(!careerSrc.includes('removeEventListener("popstate", () =>'));
  });

  it("lazy-splits heavy viewers, dashboards, PDF export, and confetti on /career/resume-review", () => {
    const resumeSrc = readSrc("app/career/resume-review/page.tsx");
    assert.ok(resumeSrc.includes('import dynamic from "next/dynamic"'));
    for (const sym of [
      "ResumeAnalysisResults",
      "ResumeHistory",
      "ResumeSeriesDashboard",
      "ResumeComparisonModal",
      "ResumeGrowthDashboard",
      "ResumeLivePreview",
    ]) {
      assert.ok(
        new RegExp(`const\\s+${sym}\\s*=\\s*dynamic\\(`).test(resumeSrc),
        `Expected ${sym} to use next/dynamic lazy loading`
      );
      assert.ok(
        !new RegExp(`import\\s+${sym}\\s+from\\s+`).test(resumeSrc),
        `Expected ${sym} not to be statically imported`
      );
    }
    assert.ok(!resumeSrc.includes('import { exportResumeAsPdf } from'));
    assert.ok(!resumeSrc.includes('import confetti from "canvas-confetti"'));
    assert.ok(resumeSrc.includes('import("@/lib/career/pdfExportHelper")'));
    assert.ok(resumeSrc.includes('import("canvas-confetti")'));
  });

  it("configures AVIF/WebP, localPatterns, and Supabase remotePatterns while keeping public assets compact", () => {
    const configSrc = readSrc("next.config.ts");
    assert.ok(configSrc.includes('"image/avif"'));
    assert.ok(configSrc.includes('"image/webp"'));
    assert.ok(configSrc.includes("localPatterns"));
    assert.ok(configSrc.includes("*.supabase.co"));

    const totalBytes = getDirBytes(path.join(FRONTEND_DIR, "public"));
    assert.ok(
      totalBytes < 20 * 1024 * 1024,
      `Expected frontend/public total < 20 MB after compression, got ${(totalBytes / 1048576).toFixed(2)} MB`
    );
  });
});

describe("Wave B — P2-03 Accessibility, Focus & Reduced Motion", () => {
  it("makes clickable career cards keyboard-accessible with role, tabIndex, aria-label, and Enter/Space activation", () => {
    const cardsSrc = readSrc("components/career/CareerCards.tsx");
    const roleMatches = cardsSrc.match(/role="button"/g) || [];
    const tabMatches = cardsSrc.match(/tabIndex=\{0\}/g) || [];
    const keyMatches = cardsSrc.match(/onKeyDown=\{/g) || [];
    const focusMatches = cardsSrc.match(/focus-visible:ring-2/g) || [];

    assert.ok(roleMatches.length >= 4, `Expected >=4 role="button" cards, found ${roleMatches.length}`);
    assert.ok(tabMatches.length >= 4, `Expected >=4 tabIndex={0} cards, found ${tabMatches.length}`);
    assert.ok(keyMatches.length >= 4, `Expected >=4 onKeyDown handlers, found ${keyMatches.length}`);
    assert.ok(focusMatches.length >= 4, `Expected >=4 focus-visible:ring-2 classes, found ${focusMatches.length}`);
  });

  it("removes hardcoded forcedTheme lock in layout.tsx so user/OS theme preferences work", () => {
    const layoutSrc = readSrc("app/layout.tsx");
    assert.ok(!layoutSrc.includes('forcedTheme="dark"'), "layout.tsx must not hardcode forcedTheme=\"dark\"");
    assert.ok(!layoutSrc.includes('localStorage.setItem("theme","dark")'), "Head script must not overwrite user theme");
    assert.ok(layoutSrc.includes("enableSystem"), "ThemeProvider must enable OS system preference");
  });

  it("enforces app-wide MotionConfig reducedMotion and CSS prefers-reduced-motion / focus-visible fallbacks", () => {
    const providerSrc = readSrc("providers/TransitionProvider.tsx");
    assert.ok(providerSrc.includes('<MotionConfig reducedMotion="user">'));

    const cssSrc = readSrc("app/globals.css");
    assert.ok(cssSrc.includes(":focus-visible"));
    assert.ok(cssSrc.includes("animation-duration: 0.01ms !important"));

    for (const rel of [
      "components/dashboard/DashboardHeroCards.tsx",
      "components/learning/LearningSkillsBanner.tsx",
      "components/PricingModal.tsx",
    ]) {
      assert.ok(
        readSrc(rel).includes("useReducedMotion"),
        `Expected ${rel} to check useReducedMotion`
      );
    }
  });
});
