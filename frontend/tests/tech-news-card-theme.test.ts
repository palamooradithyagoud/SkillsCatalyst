import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Tech News Card Theme & Parity with Learn Card Suite", () => {
  it("verifies TechNewsStories renders directly on canvas as TechNews below QuickHubNav without an outer card box", () => {
    const storiesPath = path.resolve(__dirname, "../components/tech-news/TechNewsStories.tsx");
    const dashboardPath = path.resolve(__dirname, "../app/dashboard/page.tsx");
    assert.ok(fs.existsSync(storiesPath), "TechNewsStories.tsx must exist");
    assert.ok(fs.existsSync(dashboardPath), "dashboard/page.tsx must exist");
    const src = fs.readFileSync(storiesPath, "utf-8");
    const dashSrc = fs.readFileSync(dashboardPath, "utf-8");

    assert.ok(src.includes("TechNews"), "TechNewsStories must use TechNews heading");
    assert.ok(src.includes("view all"), "TechNewsStories must render view all link");
    assert.ok(!src.includes("hub-card-shadow"), "TechNewsStories must not wrap items inside an outer card box");
    assert.ok(!src.includes("#18191F"), "TechNewsStories must not contain old dark charcoal #18191F");

    const quickIdx = dashSrc.indexOf("<QuickHubNav");
    const newsIdx = dashSrc.indexOf("<TechNewsStories");
    const friendsIdx = dashSrc.indexOf("<RecommendedFriendsStrip");
    assert.ok(
      quickIdx !== -1 && newsIdx !== -1 && friendsIdx !== -1 && newsIdx > quickIdx && newsIdx < friendsIdx,
      "Dashboard must place TechNewsStories after QuickHubNav and at the beginning of the right column above RecommendedFriendsStrip"
    );
  });

  it("verifies TechNewsSourceCircle uses dark:bg-[#1D1D1D] for inner circle cutout and pill border", () => {
    const circlePath = path.resolve(__dirname, "../components/tech-news/TechNewsSourceCircle.tsx");
    assert.ok(fs.existsSync(circlePath), "TechNewsSourceCircle.tsx must exist");
    const src = fs.readFileSync(circlePath, "utf-8");

    assert.ok(src.includes("dark:bg-[#1D1D1D]"), "TechNewsSourceCircle must use dark:bg-[#1D1D1D]");
    assert.ok(src.includes("dark:border-[#1D1D1D]"), "TechNewsSourceCircle must use dark:border-[#1D1D1D]");
    assert.ok(!src.includes("#18191F"), "TechNewsSourceCircle must not contain old #18191F");
  });

  it("verifies TechNewsWidget uses dark:bg-[#1D1D1D] and dark:border-white/[0.08]", () => {
    const widgetPath = path.resolve(__dirname, "../components/explore/TechNewsWidget.tsx");
    assert.ok(fs.existsSync(widgetPath), "TechNewsWidget.tsx must exist");
    const src = fs.readFileSync(widgetPath, "utf-8");

    assert.ok(src.includes("dark:bg-[#1D1D1D]"), "TechNewsWidget must use dark:bg-[#1D1D1D]");
    assert.ok(src.includes("dark:border-white/[0.08]"), "TechNewsWidget must use dark:border-white/[0.08]");
    assert.ok(!src.includes("#18191F"), "TechNewsWidget must not contain old #18191F");
    assert.ok(!src.includes("<Newspaper"), "TechNewsWidget empty state must not render the removed Newspaper purple icon");
    assert.ok(!src.includes("bg-purple-900/30"), "TechNewsWidget empty state must not render the purple icon container");
  });

  it("verifies globals.css exports FramerStory effect classes and reduced-motion rules", () => {
    const cssPath = path.resolve(__dirname, "../app/globals.css");
    assert.ok(fs.existsSync(cssPath), "app/globals.css must exist");
    const css = fs.readFileSync(cssPath, "utf-8");

    for (const selector of [
      ".sc-fs-no-scrollbar",
      ".sc-fs-thumb-ring",
      ".sc-fs-icon-btn",
      ".sc-fs-nav",
      ".sc-fs-cta-shimmer",
      "sc-fs-heart-burst",
      "sc-fs-media-zoom",
      ".sc-fs-media-img",
      "prefers-reduced-motion: reduce",
    ]) {
      assert.ok(css.includes(selector), `globals.css must define FramerStory style ${selector}`);
    }
  });

  it("verifies TechNewsSourceCircle and TechNewsWidget use FramerStory effects without purple accents", () => {
    const circleSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/tech-news/TechNewsSourceCircle.tsx"),
      "utf-8"
    );
    assert.ok(circleSrc.includes("sc-fs-thumb-ring"), "TechNewsSourceCircle must use sc-fs-thumb-ring");
    assert.ok(circleSrc.includes("#D5FF38"), "TechNewsSourceCircle must use Acid Lime #D5FF38");
    assert.ok(!circleSrc.includes("purple-") && !circleSrc.includes("indigo-"), "TechNewsSourceCircle must not use purple/indigo");

    const widgetSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/explore/TechNewsWidget.tsx"),
      "utf-8"
    );
    assert.ok(widgetSrc.includes("TechNewsSourceCircle"), "TechNewsWidget must render FramerStory source ring strip");
    assert.ok(widgetSrc.includes("sc-fs-no-scrollbar"), "TechNewsWidget must use sc-fs-no-scrollbar");
    assert.ok(widgetSrc.includes("sc-fs-media-img"), "TechNewsWidget must apply sc-fs-media-img on covers");
    assert.ok(widgetSrc.includes("sc-fs-icon-btn"), "TechNewsWidget must use sc-fs-icon-btn for play circle");
    assert.ok(widgetSrc.includes("sc-fs-cta-shimmer"), "TechNewsWidget must apply sc-fs-cta-shimmer on Watch Story CTA");
    assert.ok(widgetSrc.includes("useReducedMotion"), "TechNewsWidget must respect reduced motion");
    assert.ok(widgetSrc.includes("[0.16, 1, 0.3, 1]"), "TechNewsWidget must use FramerStory cubic-bezier easing");
    assert.ok(widgetSrc.includes('aria-label="Refresh stories feed"'), "TechNewsWidget must preserve refresh aria-label");
    assert.ok(
      !widgetSrc.includes("purple-") && !widgetSrc.includes("indigo-") && !widgetSrc.includes("#311042"),
      "TechNewsWidget must not contain legacy purple/indigo colors"
    );
  });

  it("verifies TechNewsStoryViewer implements FramerStory playback, hold-to-pause, shimmer, and heart burst", () => {
    const viewerSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/tech-news/TechNewsStoryViewer.tsx"),
      "utf-8"
    );
    for (const token of [
      "AnimatePresence",
      "useReducedMotion",
      "HOLD_TO_PAUSE_MS",
      "scale(0.98)",
      "blur-[28px]",
      "barsRef",
      "sc-fs-media-img",
      "sc-fs-icon-btn",
      "sc-fs-nav",
      "sc-fs-cta-shimmer",
      "sc-fs-heart-burst",
    ]) {
      assert.ok(viewerSrc.includes(token), `TechNewsStoryViewer must include ${token}`);
    }
    assert.ok(!viewerSrc.includes("getHoursRemaining"), "TechNewsStoryViewer must not render time-left badge");
    assert.ok(!viewerSrc.includes("currentStory.summary"), "TechNewsStoryViewer must show only headline without description");
  });

  it("verifies TechNewsWidget renders headline-only side-by-side mobile cards and detail page removes purple with left image + Why it matters below", () => {
    const widgetSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/explore/TechNewsWidget.tsx"),
      "utf-8"
    );
    assert.ok(widgetSrc.includes("grid-cols-2"), "TechNewsWidget must keep stories side-by-side in 2 columns on mobile");
    assert.ok(!widgetSrc.includes("48h Curated Story"), "TechNewsWidget must not render 48h Curated Story badge");
    assert.ok(!widgetSrc.includes("getHoursRemaining"), "TechNewsWidget must not render time-left badge");
    assert.ok(!widgetSrc.includes("{story.summary}"), "TechNewsWidget cards must show only headline without summary description");

    const detailSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/tech-news/[id]/page.tsx"),
      "utf-8"
    );
    assert.ok(!/purple|indigo|violet/i.test(detailSrc), "Tech News detail page must not contain any purple/indigo/violet classes");
    assert.ok(detailSrc.includes("Why it matters"), "Tech News detail page must render Why it matters section");
    assert.ok(detailSrc.includes("aspect-[9/16]"), "Tech News detail page must keep cover image in 9:16 portrait aspect ratio");
    assert.ok(detailSrc.includes("grid-cols-[120px_1fr]"), "Tech News detail page must keep 9:16 image and headline side by side on mobile above the fold");
    assert.ok(detailSrc.includes("data-hide-bottombar"), "Tech News detail page must hide bottom dock on mobile for distraction-free reading");
    assert.ok(detailSrc.includes("md:grid-cols-[240px_1fr]"), "Tech News detail page must place 9:16 image on the left column aligned cleanly with open typography");
    assert.ok(!detailSrc.includes("border-l-[#D5FF38]"), "Why it matters must render directly on the page canvas without a card box");
  });
});
