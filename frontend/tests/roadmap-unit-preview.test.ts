import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getRoadmapLessonGroups } from "@/data/roadmaps/lessonsCatalog";

const FRONTEND_ROOT = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_ROOT, relPath), "utf8");
}

describe("UI/UX Unit 1 Your AI Design Studio modal and coded animation", () => {
  it("stores PART 1 · UNIT 1 metadata, summary, 8 sub-lessons, and CTA on lesson 1 in lessonsCatalog", () => {
    const groups = getRoadmapLessonGroups("ui-ux-designer");
    const firstLesson = groups[0]?.lessons[0];

    assert.ok(firstLesson, "Unit 1 must exist");
    assert.strictEqual(firstLesson.title, "Your AI design studio");
    assert.strictEqual(firstLesson.partLabel, "PART 1 · UNIT 1");
    assert.strictEqual(
      firstLesson.summary,
      "Set up your tools, learn how AI works, write briefs and start your design journal."
    );
    assert.strictEqual(firstLesson.previewAnimation, "ai-design-studio");
    assert.strictEqual(firstLesson.subLessons?.length, 8);
    assert.deepStrictEqual(firstLesson.subLessons?.[0], {
      code: "1.1",
      title: "Make something in two minutes",
    });
    assert.deepStrictEqual(firstLesson.subLessons?.[7], {
      code: "1.8",
      title: "Project: Same brief, three tools",
    });
    assert.strictEqual(firstLesson.ctaLabel, "Start Unit 1 free");
    assert.strictEqual(firstLesson.ctaSubtext, undefined);
  });

  it("codes Image 2 studio wireframe animation without pasting static images", () => {
    const src = readFile("components/roadmaps/AiDesignStudioAnimation.tsx");
    assert.ok(!src.includes("<img"), "Must use code geometry, not an <img> tag");
    assert.ok(!src.includes("<Image"), "Must use code geometry, not a pasted PNG");
    assert.ok(src.includes("#D5FF38"), "Must include signature acid lime dot/tile accent");
    assert.ok(src.includes("[0, 1, 2, 3]"), "Must render the 4 left-rail tool tiles");
    assert.ok(src.includes("border-dashed"), "Must render the 3 dashed wireframe canvas frames");
    assert.ok(src.includes("STUDIO_VARIANTS"), "Must animate across the 3 canvas variants");
    assert.ok(src.includes("useReducedMotion"), "Must respect reduced motion preferences");
  });

  it("renders Image 3 unit preview layout dynamically in RoadmapUnitPreviewModal", () => {
    const modalSrc = readFile("components/roadmaps/RoadmapUnitPreviewModal.tsx");
    const treeSrc = readFile("components/roadmaps/RoadmapFlowchartTree.tsx");

    assert.ok(modalSrc.includes("AiDesignStudioAnimation"), "Modal must embed coded studio animation");
    assert.ok(modalSrc.includes("Lessons in this unit"), "Modal must render dynamic unit lesson heading");
    assert.ok(modalSrc.includes("subLessons"), "Modal must render sub-lessons list dynamically");
    assert.ok(modalSrc.includes("bg-[#D5FF38]") && modalSrc.includes("text-[#0D0F12]"), "Primary CTA must use acid lime #D5FF38 with dark text");
    assert.ok(!modalSrc.includes("Free, no card needed"), "Modal must not include card-disclaimer text");
    assert.ok(modalSrc.includes("createPortal(modalContent, document.body)"), "Modal must portal to document.body above navbar/sidebar stacking contexts");
    assert.ok(modalSrc.includes("md:grid-cols-[1.05fr_1fr]") && modalSrc.includes("md:max-w-[740px]"), "Modal must use compact two-column layout on desktop viewports");
    assert.ok(modalSrc.includes("useReducedMotion"), "Modal must honor reduced motion");
    assert.ok(treeSrc.includes("RoadmapUnitPreviewModal"), "Tree must render RoadmapUnitPreviewModal");
    assert.ok(!treeSrc.includes("Your AI design studio"), "Tree must stay data-driven without hardcoding titles");
  });
});
