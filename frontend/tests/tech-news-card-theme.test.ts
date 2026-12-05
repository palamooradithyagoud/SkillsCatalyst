import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Tech News Card Theme & Parity with Learn Card Suite", () => {
  it("verifies TechNewsStories uses the Learn card theme (#1D1D1D) and not dark charcoal (#18191F)", () => {
    const storiesPath = path.resolve(__dirname, "../components/tech-news/TechNewsStories.tsx");
    assert.ok(fs.existsSync(storiesPath), "TechNewsStories.tsx must exist");
    const src = fs.readFileSync(storiesPath, "utf-8");

    // Must use Learn card background and border
    assert.ok(src.includes("dark:bg-[#1D1D1D]"), "TechNewsStories must use dark:bg-[#1D1D1D] matching Learn card");
    assert.ok(src.includes("dark:border-white/[0.08]"), "TechNewsStories must use dark:border-white/[0.08] matching Learn card");
    assert.ok(src.includes("rounded-[20px] sm:rounded-[24px]"), "TechNewsStories must use rounded-[20px] sm:rounded-[24px] matching Learn card");
    assert.ok(src.includes("hub-card-shadow"), "TechNewsStories must use hub-card-shadow");

    // Must not contain old dark charcoal #18191F
    assert.ok(!src.includes("#18191F"), "TechNewsStories must not contain old dark charcoal #18191F");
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
  });
});
