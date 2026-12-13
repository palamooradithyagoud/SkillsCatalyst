import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Dashboard Removed Widgets Regression", () => {
  it("omits DashboardHeroCards and MoodCalendarWidget from app/dashboard/page.tsx", () => {
    const dashboardPath = path.resolve(__dirname, "../app/dashboard/page.tsx");
    assert.ok(fs.existsSync(dashboardPath), "frontend/app/dashboard/page.tsx must exist");
    const src = fs.readFileSync(dashboardPath, "utf-8");

    assert.ok(
      !src.includes("DashboardHeroCards"),
      "DashboardHeroCards must not be imported or rendered on dashboard/page.tsx"
    );
    assert.ok(
      !src.includes("MoodCalendarWidget"),
      "MoodCalendarWidget must not be imported or rendered on dashboard/page.tsx"
    );

    assert.ok(src.includes("<EventHeroCard"), "Dashboard must keep EventHeroCard");
    assert.ok(src.includes("<QuickHubNav"), "Dashboard must keep QuickHubNav");
    assert.ok(src.includes("<TechNewsStories"), "Dashboard must keep TechNewsStories");
    assert.ok(src.includes('showOnly="trending-skills"'), "Dashboard must keep Trending Skills");
  });
});
