import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MODAL_PATH = path.resolve(CURRENT_DIR, "../components/PlacementPrepModal.tsx");
const modalSource = fs.readFileSync(MODAL_PATH, "utf-8");

describe("PlacementPrepModal progress tracking, question counts, and free badge styling", () => {
  it("fetches active question counts per topic via fetchTopicQuestionCounts and resolves real topic counts", () => {
    assert.match(modalSource, /fetchTopicQuestionCounts/);
    assert.match(modalSource, /topicCountsMap\[topicName\]/);
    assert.match(modalSource, /const tCount = getTopicQuestionCount\(t\.name\)/);
  });

  it("includes userProgressMap and getTopicQuestionCount in getFilteredTopicsForSection dependencies", () => {
    assert.match(
      modalSource,
      /\[userProgressMap,\s*getTopicQuestionCount,\s*bookmarkedTopicKeys,\s*quickFilterTab,\s*searchQuery,\s*selectedStatusFilter,\s*selectedSort\]/
    );
  });

  it("accumulates actual solved_count instead of attempted_count for category Solved totals", () => {
    assert.match(modalSource, /solvedCount \+= solved;/);
    assert.doesNotMatch(modalSource, /solvedCount \+= attempted;/);
  });

  it("removes attempted counts and Total Attempts row from progress tracker and topic rows", () => {
    assert.doesNotMatch(modalSource, /Total Attempts/);
    assert.doesNotMatch(modalSource, /attemptedCount\} attempted/);
  });

  it("renders topic question count on the left and plain solved text on the right without acid-lime pill or 3 Free Questions text", () => {
    const rowBlockMatch = modalSource.match(/sectionTopicList\.map[\s\S]*?<button/);
    assert.ok(rowBlockMatch, "Expected sectionTopicList row block");
    const rowMarkup = rowBlockMatch[0];

    assert.doesNotMatch(rowMarkup, /3 Free Questions/);
    const qIdx = rowMarkup.indexOf("{item.questionCount} Questions");
    const solvedIdx = rowMarkup.indexOf("{item.solvedCount}/{item.questionCount} Solved");
    assert.ok(qIdx !== -1 && solvedIdx !== -1 && qIdx < solvedIdx, "Expected question count on left of solved count");

    const solvedSpanMatch = rowMarkup.match(/<span[^>]*>\s*\{item\.solvedCount\}\/\{item\.questionCount\} Solved\s*<\/span>/);
    assert.ok(solvedSpanMatch, "Expected direct inline solved span");
    assert.doesNotMatch(solvedSpanMatch[0], /\bbg-/);
    assert.doesNotMatch(solvedSpanMatch[0], /\bborder\b|\bborder-/);
    assert.doesNotMatch(solvedSpanMatch[0], /\brounded-full\b/);
    assert.doesNotMatch(solvedSpanMatch[0], /#D5FF38/);
  });

  it("renders remaining quiz header 3 Free Questions without pill background or border box overlays", () => {
    const matches = modalSource.match(/<span[^>]*>\s*3 Free Questions\s*<\/span>/g) || [];
    assert.equal(matches.length, 1, "Expected 1 remaining '3 Free Questions' label in quiz header only");
    assert.doesNotMatch(matches[0], /\bbg-/);
    assert.doesNotMatch(matches[0], /\bborder\b|\bborder-/);
    assert.doesNotMatch(matches[0], /\brounded-full\b/);
  });
});
