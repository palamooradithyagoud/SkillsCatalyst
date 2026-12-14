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

    const stripPath = path.resolve(__dirname, "../components/dashboard/StreakCoinsXpStrip.tsx");
    assert.ok(fs.existsSync(stripPath), "StreakCoinsXpStrip component must exist");
    const stripSrc = fs.readFileSync(stripPath, "utf-8");

    assert.ok(src.includes("<EventHeroCard"), "Dashboard must keep EventHeroCard");
    assert.ok(src.includes("<QuickHubNav"), "Dashboard must keep QuickHubNav");
    assert.ok(src.includes("<TechNewsStories"), "Dashboard must keep TechNewsStories");
    assert.ok(src.includes("<RecommendedFriendsStrip"), "Dashboard must keep RecommendedFriendsStrip");
    assert.ok(src.includes("<StreakCoinsXpStrip"), "Dashboard must render StreakCoinsXpStrip below RecommendedFriendsStrip");
    assert.ok(src.includes("data?.user?.streakDays") && src.includes("xp={"), "Dashboard must wire real streakDays and XP to StreakCoinsXpStrip");
    const recIdx = src.indexOf("<RecommendedFriendsStrip");
    const stripIdx = src.indexOf("<StreakCoinsXpStrip");
    assert.ok(recIdx !== -1 && stripIdx > recIdx, "StreakCoinsXpStrip must render directly below RecommendedFriendsStrip");
    assert.ok(
      stripSrc.includes("OUTER_FLAME_PATH") &&
        stripSrc.includes("STREAK") &&
        stripSrc.includes("DIAMONDS") &&
        stripSrc.includes("XP"),
      "StreakCoinsXpStrip must reuse the brand flame mascot and render STREAK, DIAMONDS, and XP cards"
    );
    assert.ok(
      !src.includes('showOnly="trending-skills"') && !src.includes("<MetricCards"),
      "Dashboard must omit hardcoded Trending Skills widget"
    );
  });
});
