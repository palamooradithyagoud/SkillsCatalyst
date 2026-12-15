import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { FEATURED_COURSES } from "../components/dashboard/FeaturedCoursesStrip";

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
    assert.ok(src.includes("<FeaturedCoursesStrip"), "Dashboard must render FeaturedCoursesStrip below main grid");

    const coursesPath = path.resolve(__dirname, "../components/dashboard/FeaturedCoursesStrip.tsx");
    assert.ok(fs.existsSync(coursesPath), "FeaturedCoursesStrip component must exist");
    const coursesSrc = fs.readFileSync(coursesPath, "utf-8");
    assert.ok(
      coursesSrc.includes("linear-gradient") &&
        !coursesSrc.includes("<img") &&
        !coursesSrc.includes("course.duration"),
      "FeaturedCoursesStrip must render gradient banners instead of raster image tags or course duration labels"
    );
    assert.deepStrictEqual(
      FEATURED_COURSES.map((course) => course.id),
      ["python", "java", "linux", "dsa", "react"],
      "FeaturedCoursesStrip must preserve Python, Java, Linux, DSA, React in exact order"
    );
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
    assert.ok(
      !src.includes("💖"),
      "Dashboard footer must not render the heart emoji"
    );
    assert.ok(src.includes("<AiCatalystBanner"), "Dashboard must render AiCatalystBanner below FeaturedCoursesStrip");

    const coursesIdx = src.indexOf("<FeaturedCoursesStrip");
    const aiBannerIdx = src.indexOf("<AiCatalystBanner");
    assert.ok(coursesIdx !== -1 && aiBannerIdx > coursesIdx, "AiCatalystBanner must render below FeaturedCoursesStrip");

    const aiBannerPath = path.resolve(__dirname, "../components/dashboard/AiCatalystBanner.tsx");
    assert.ok(fs.existsSync(aiBannerPath), "AiCatalystBanner component must exist");
    const aiBannerSrc = fs.readFileSync(aiBannerPath, "utf-8");
    const butterflyPath = path.resolve(__dirname, "../components/dashboard/DreamcoreButterfly.tsx");
    assert.ok(fs.existsSync(butterflyPath), "DreamcoreButterfly component must exist");
    const butterflySrc = fs.readFileSync(butterflyPath, "utf-8");
    assert.ok(
      aiBannerSrc.includes("linear-gradient(90deg") &&
        aiBannerSrc.includes("#1B1C20") &&
        aiBannerSrc.includes("<DreamcoreButterfly") &&
        aiBannerSrc.includes("PRICING_PLANS_CONFIG") &&
        aiBannerSrc.includes('href="/pro"') &&
        !aiBannerSrc.includes("AI Catalyst") &&
        !aiBannerSrc.includes("Ask AI Catalyst") &&
        !aiBannerSrc.includes("border-[#"),
      "AiCatalystBanner must render the dark charcoal to Acid Lime gradient, DreamcoreButterfly, and Pro 70% OFF discount link without AI Catalyst text or border stroke"
    );
    assert.ok(
      butterflySrc.includes("rgb(232, 180, 240)") &&
        butterflySrc.includes("rgb(184, 232, 252)") &&
        butterflySrc.includes("pointermove") &&
        butterflySrc.includes("pointerleave") &&
        aiBannerSrc.includes("containerRef={cardRef}"),
      "DreamcoreButterfly must preserve its Morpho palette and scope cursor movement strictly to the banner card container"
    );
  });
});
