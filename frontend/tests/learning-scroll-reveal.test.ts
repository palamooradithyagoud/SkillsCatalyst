import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

describe("Learning section smooth scroll reveal after searching videos", () => {
  it("renders searched PlaylistCard entries inside shared SmoothReveal scroll reveal", () => {
    const src = readFile("components/learning/PlaylistCard.tsx");
    assert.ok(
      src.includes('import SmoothReveal from "@/components/landing/SmoothReveal"'),
      "PlaylistCard must reuse SmoothReveal"
    );
    assert.ok(src.includes("<SmoothReveal"), "PlaylistCard must wrap card inside SmoothReveal");
    assert.ok(src.includes("amount={0.12}"), "PlaylistCard SmoothReveal should trigger at 12% visibility");
  });

  it("remounts results per search term with header reveal and bounded column stagger in SearchResults", () => {
    const src = readFile("components/learning/SearchResults.tsx");
    assert.ok(
      src.includes("key={`results-${searchTerm}`}"),
      "SearchResults must key results by searchTerm so new searches re-trigger reveal"
    );
    assert.ok(
      src.includes('id="learning-search-results"'),
      "SearchResults must expose learning-search-results anchor"
    );
    assert.ok(src.includes("whileInView={{ opacity: 1, y: 0 }}"), "SearchResults header must reveal in view");
    assert.ok(src.includes("(i % 3) * 0.065"), "SearchResults should use per-row column stagger");
    assert.ok(src.includes("useReducedMotion"), "SearchResults must support reduced motion");
  });

  it("scrolls offscreen search results smoothly into view and reveals Learning Space cards", () => {
    const src = readFile("app/learning/page.tsx");
    assert.ok(
      src.includes("learning-search-results") && src.includes("scrollIntoView"),
      "LearningPage must scroll search results into view when below threshold"
    );
    assert.ok(
      src.includes("<SmoothReveal") && src.includes("(idx % 3) * 0.065"),
      "Your Learning Space saved cards must also reveal smoothly on scroll"
    );
  });
});
