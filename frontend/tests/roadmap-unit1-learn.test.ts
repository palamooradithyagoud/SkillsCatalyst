import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getRoadmapLessonGroups } from "@/data/roadmaps/lessonsCatalog";
import {
  BUILD_IT_CHALLENGE,
  GAME_1_SUMMARY_NOTES,
  POSTER_ANATOMY_PARTS,
  POSTER_COLOR_SCHEMES,
  PRIMARY_POSTER_EVENT,
  READING_ORDER_STEPS,
  REAL_WEBSITE_SKETCHES,
  SQUINT_QUIZ_OPTIONS,
  THREE_DESIGN_TESTS,
  UNIT_1_LESSONS,
  UNIT_1_META,
  WORDS_TO_KNOW,
} from "@/data/roadmaps/unit1CourseData";
import { getContrastRatio } from "@/components/roadmaps/learn/PosterHierarchyGame";

const FRONTEND_ROOT = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_ROOT, relPath), "utf8");
}

describe("UI/UX Unit 1 interactive Learn experience and games", () => {
  it("provides full structured course data, 8 sub-lessons, anatomy, quiz options, and challenge steps", () => {
    assert.strictEqual(UNIT_1_META.unitNumber, 1);
    assert.strictEqual(UNIT_1_META.title, "Your AI design studio");
    assert.strictEqual(UNIT_1_LESSONS.length, 8);
    assert.strictEqual(UNIT_1_LESSONS[0].code, "1.1");
    assert.strictEqual(UNIT_1_LESSONS[0].title, "Make something in two minutes");
    assert.strictEqual(UNIT_1_LESSONS[0].hasFullInteractiveLesson, true);
    assert.strictEqual(UNIT_1_LESSONS[7].code, "1.8");

    assert.strictEqual(PRIMARY_POSTER_EVENT.headline, "Pixel & Type");
    assert.strictEqual(PRIMARY_POSTER_EVENT.ctaLabel, "Save Seat");
    assert.strictEqual(POSTER_COLOR_SCHEMES.length, 5);
    assert.strictEqual(GAME_1_SUMMARY_NOTES.length, 3);
    assert.strictEqual(POSTER_ANATOMY_PARTS.length, 6);
    assert.strictEqual(READING_ORDER_STEPS.length, 3);
    assert.strictEqual(WORDS_TO_KNOW.length, 5);
    assert.strictEqual(THREE_DESIGN_TESTS.length, 3);
    assert.strictEqual(REAL_WEBSITE_SKETCHES.length, 2);
    assert.strictEqual(BUILD_IT_CHALLENGE.starterHeadline, "Launchpad Demo");
    assert.strictEqual(BUILD_IT_CHALLENGE.steps.length, 5);

    const correctOption = SQUINT_QUIZ_OPTIONS.find((opt) => opt.isCorrect);
    assert.strictEqual(correctOption?.id, "B");
  });

  it("computes accurate WCAG contrast ratios for poster palettes", () => {
    const indigoWhite = getContrastRatio("#4F3DF5", "#FFFFFF");
    assert.ok(indigoWhite > 5.5 && indigoWhite < 7.5, `Expected ~6.2:1 contrast, got ${indigoWhite}`);
    const obsidianWhite = getContrastRatio("#0F1116", "#FFFFFF");
    assert.ok(obsidianWhite > 17, `Expected >17:1 contrast, got ${obsidianWhite}`);
  });

  it("wires Unit 1 learnBaseHref from catalog into modal links and hero Continue Learning CTA", () => {
    const groups = getRoadmapLessonGroups("ui-ux-designer");
    assert.strictEqual(groups[0]?.lessons[0]?.learnBaseHref, "/roadmaps/ui-ux-designer/learn");

    const modalSrc = readFile("components/roadmaps/RoadmapUnitPreviewModal.tsx");
    const heroSrc = readFile("components/roadmaps/RoadmapDetailHero.tsx");

    assert.ok(modalSrc.includes("learnBaseHref"), "Modal must read learnBaseHref to link lessons");
    assert.ok(modalSrc.includes("Link"), "Modal must route sub-lessons and primary CTA using Link");
    assert.ok(heroSrc.includes("learnBaseHref"), "Hero Continue Learning must link to Unit 1 learn route");
  });

  it("builds the Learn page with left Part 1 navigation, reserved 16:9 video player slot, and both coded games", () => {
    const pageSrc = readFile("app/roadmaps/[id]/learn/page.tsx");
    const learnViewSrc = readFile("components/roadmaps/learn/UnitStudioLearnView.tsx");
    const game1Src = readFile("components/roadmaps/learn/PosterHierarchyGame.tsx");
    const game2Src = readFile("components/roadmaps/learn/SquintQuizGame.tsx");

    assert.ok(pageSrc.includes("UnitStudioLearnView"), "Learn route page must render UnitStudioLearnView");
    assert.ok(pageSrc.includes("Suspense"), "Learn route page must wrap searchParams consumer in Suspense");

    assert.ok(learnViewSrc.includes("aspect-video"), "Learn view must reserve a 16:9 video player container");
    assert.ok(learnViewSrc.includes("Video Slot Ready"), "Learn view must clearly label reserved video slot");
    assert.ok(learnViewSrc.includes("PosterHierarchyGame"), "Learn view must mount Game 1 below video slot");
    assert.ok(learnViewSrc.includes("SquintQuizGame"), "Learn view must mount Game 2 below Words to know");
    assert.ok(learnViewSrc.includes("Unit overview"), "Sidebar must include Unit overview");
    assert.ok(learnViewSrc.includes("Unit 2"), "Sidebar must preview next Unit 2");
    assert.ok(learnViewSrc.includes("EYE_SCAN_PATH") && learnViewSrc.includes("animateMotion"), "Reading order diagram must animate the eye-scan path");
    assert.ok(learnViewSrc.includes("<SmoothReveal"), "Learn view sections must use SmoothReveal scroll animations");
    assert.ok(!learnViewSrc.includes("<img"), "Learn view must be code-built without static <img> pastes");

    assert.ok(game1Src.includes("Reading order"), "Game 1 must include Reading order eye-path toggle");
    assert.ok(game1Src.includes("Squint"), "Game 1 must include Squint blur mode");
    assert.ok(game1Src.includes("Headline Size"), "Game 1 must include headline size slider");
    assert.ok(game1Src.includes("<SmoothReveal"), "Game 1 must wrap cards in SmoothReveal");
    assert.ok(game2Src.includes("SQUINT_QUIZ_OPTIONS"), "Game 2 must render data-driven Squint Quiz options");
    assert.ok(game2Src.includes("<SmoothReveal"), "Game 2 must use SmoothReveal scroll reveals");
  });
});
