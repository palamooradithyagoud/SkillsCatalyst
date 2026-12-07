import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LANDING_NAV_ITEMS, resolveLandingDropdownHref } from "@/components/landing/landingNavData";
import PracticeOverview from "@/components/PracticeOverview";

const FRONTEND_ROOT = process.cwd();

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_ROOT, relPath), "utf8");
}

describe("P3 Batch 2 (P3-02) — Honest Product Copy & Real Overview Activity", () => {
  it("removes unimplemented compiler, voice mock interview, and 10k Discord claims from marketing/pricing/legal copy", () => {
    const navJson = JSON.stringify(LANDING_NAV_ITEMS);
    for (const stale of [
      "Interactive Compilers",
      "AI Mock Interviews",
      "Discord Tech Community",
      "10,000+",
      "compilers and public pods",
    ]) {
      assert.ok(!navJson.includes(stale), `LANDING_NAV_ITEMS still contains stale claim: ${stale}`);
    }

    assert.strictEqual(
      resolveLandingDropdownHref("explore", "Hackathons & Events"),
      "/explore?tab=events"
    );
    assert.strictEqual(
      resolveLandingDropdownHref("explore", "Verified Scholarships"),
      "/explore?tab=scholarships"
    );

    const filesToAudit = [
      "components/landing/SkillsCatalystDesktopHero.tsx",
      "components/landing/LandingNavbar.tsx",
      "components/landing/LandingKineticMobileNav.tsx",
      "components/landing/StructuredCareerPathSection.tsx",
      "components/landing/SkillsCatalystFooterSection.tsx",
      "components/pricing/PricingCards.tsx",
      "components/pricing/SkillsCatalystPricingSection.tsx",
      "app/pricing/page.tsx",
      "app/layout.tsx",
      "app/terms-conditions/page.tsx",
      "components/legal/PrivacyPolicyContent.tsx",
    ];

    const forbiddenPhrases = [
      "Interactive Compilers",
      "In-Browser Code Compilers",
      "Interactive Code Sandbox",
      "compiler sandboxes",
      "interactive compilers",
      "interactive compiler",
      "Discord Tech Community",
      "10,000+ ambitious developers",
      "AI voice & technical coding rounds",
      "Full AI Mock technical & voice interview rounds",
      "AI Mock Technical Interviews",
      "ai mock interview",
      "AI mock interview",
    ];

    for (const rel of filesToAudit) {
      const content = readFrontend(rel);
      for (const phrase of forbiddenPhrases) {
        assert.ok(
          !content.includes(phrase),
          `${rel} must not contain stale/unimplemented claim "${phrase}"`
        );
      }
    }
  });

  it("removes Coming Soon dead cards from mobile quick dock and dead 42 threads badge copy from admin", () => {
    const dockSrc = readFrontend("components/dashboard/DashboardMobileDock.tsx");
    assert.ok(!dockSrc.includes("comingSoon"), "DashboardMobileDock must not define comingSoon stubs");
    assert.ok(!dockSrc.includes("Coming Soon"), "DashboardMobileDock must not show Coming Soon banner");
    assert.ok(dockSrc.includes('url: "/practice"'));
    assert.ok(dockSrc.includes('url: "/career/resume-review"'));

    const adminSrc = readFrontend("app/admin/page.tsx");
    assert.ok(!adminSrc.includes("Community Hub Clean & Active"));

    const dashboardApiSrc = readFrontend("lib/api/dashboard.ts");
    assert.ok(
      dashboardApiSrc.includes("if (!backendData.metrics.roadmapProgress)"),
      "mergeLocalDashboardMetrics must preserve server-provided roadmapProgress"
    );
  });

  it("renders PracticeOverview with real weeklyChartData via React DOM SSR", () => {
    const htmlPopulated = renderToStaticMarkup(
      React.createElement(PracticeOverview, {
        problemsSolved: 42,
        successRate: 88,
        weeklyChartData: [
          { day: "Mon", solved: 2 },
          { day: "Tue", solved: 0 },
          { day: "Wed", solved: 5 },
          { day: "Thu", solved: 1 },
          { day: "Fri", solved: 3 },
          { day: "Sat", solved: 0 },
          { day: "Sun", solved: 4 },
        ],
      })
    );

    assert.ok(htmlPopulated.includes("15 actions this week"));
    assert.ok(htmlPopulated.includes('title="Wed: 5"'));
    assert.ok(!htmlPopulated.includes("No solves recorded"));

    const htmlEmpty = renderToStaticMarkup(
      React.createElement(PracticeOverview, {
        problemsSolved: 0,
        successRate: 0,
      })
    );
    assert.ok(htmlEmpty.includes("No solves recorded"));
  });
});
