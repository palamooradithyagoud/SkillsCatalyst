import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

describe("Practice section smooth scroll reveal for questions", () => {
  it("wraps company QuestionRow inside SmoothReveal with bounded stagger and keys by company/period", () => {
    const rowSrc = readFile("components/practice/QuestionRow.tsx");
    const tableSrc = readFile("components/practice/QuestionListTable.tsx");

    assert.ok(rowSrc.includes("<SmoothReveal"), "QuestionRow must use SmoothReveal");
    assert.ok(rowSrc.includes("(idx % 6) * 0.03"), "QuestionRow stagger must stay bounded per row batch");
    assert.ok(
      tableSrc.includes("key={`${company}-${periodLabel}-${q.id}-${idx}`}"),
      "QuestionListTable must key rows by company and period to replay reveal cleanly on switch"
    );
  });

  it("wraps DSA sheet categories and problem rows in SmoothReveal across all sheets", () => {
    for (const file of [
      "components/practice/PenguinDSASheetView.tsx",
      "components/practice/ShradhaDSASheetView.tsx",
      "components/practice/StriverA2ZDSASheetView.tsx",
    ]) {
      const src = readFile(file);
      assert.ok(src.includes('import SmoothReveal from "@/components/landing/SmoothReveal"'), `${file} must import SmoothReveal`);
      assert.ok(src.includes("(catIdx % 5) * 0.04"), `${file} category accordions must use SmoothReveal stagger`);
      assert.ok(src.includes("(pIdx % 6) * 0.025"), `${file} question rows must use bounded SmoothReveal stagger`);
    }
  });

  it("adds inner-scroll whileInView reveal to PracticeTopicDrawer rows and BeginnerDSATree categories", () => {
    const drawerSrc = readFile("components/PracticeTopicDrawer.tsx");
    const treeSrc = readFile("components/practice/BeginnerDSATree.tsx");

    assert.ok(drawerSrc.includes("drawerScrollRef"), "PracticeTopicDrawer must attach drawerScrollRef");
    assert.ok(drawerSrc.includes("<motion.tr"), "PracticeTopicDrawer table rows must use motion.tr");
    assert.ok(
      drawerSrc.includes("root: drawerScrollRef"),
      "PracticeTopicDrawer row viewport must observe inside drawerScrollRef"
    );
    assert.ok(drawerSrc.includes("useReducedMotion"), "PracticeTopicDrawer must honor reduced motion");

    assert.ok(treeSrc.includes("whileInView={{ opacity: 1, y: 0 }}"), "BeginnerDSATree categories must reveal on scroll");
    assert.ok(treeSrc.includes("useReducedMotion"), "BeginnerDSATree must honor reduced motion");
  });
});
