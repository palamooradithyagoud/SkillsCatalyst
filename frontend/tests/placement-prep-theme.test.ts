import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = process.cwd();

describe("PlacementPrepModal solid dark + acid-lime theme (Aptitude, Reasoning, Verbal Ability)", () => {
  const modalPath = path.join(FRONTEND_DIR, "components", "PlacementPrepModal.tsx");
  const src = fs.readFileSync(modalPath, "utf8");

  it("removes all purple/violet/indigo/fuchsia accents across all three placement prep categories", () => {
    const forbiddenColorRe = /\b(bg|text|border|from|via|to|ring|shadow|fill|stroke)-(purple|violet|indigo|fuchsia)-/;
    const match = src.match(forbiddenColorRe);
    assert.strictEqual(match, null, `Unexpected purple/indigo/violet class found: ${match?.[0]}`);
  });

  it("removes backdrop-blur glass backgrounds and translucent dark badge overlays", () => {
    assert.ok(!src.includes("backdrop-blur"), "PlacementPrepModal must not contain backdrop-blur glass styles");
    assert.ok(
      !src.includes("dark:bg-purple") && !src.includes("dark:bg-amber-950/40") && !src.includes("dark:bg-emerald-950/40"),
      "PlacementPrepModal dark mode pills must use solid matte surfaces instead of translucent alpha glass"
    );
  });

  it("applies Acid Lime (#D5FF38) across Aptitude, Logical Reasoning, Verbal Ability, and quiz controls", () => {
    const acidCount = (src.match(/#D5FF38/g) || []).length;
    assert.ok(acidCount >= 20, `Expected #D5FF38 acid lime across modal controls and Logical Reasoning theme, found ${acidCount}`);
    assert.ok(src.includes('category: "Quantitative Aptitude"'), "Missing Quantitative Aptitude section");
    assert.ok(src.includes('category: "Logical Reasoning"'), "Missing Logical Reasoning section");
    assert.ok(src.includes('category: "Verbal Ability"'), "Missing Verbal Ability section");
  });
});
