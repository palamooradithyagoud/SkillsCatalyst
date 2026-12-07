import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = process.cwd();

describe("P3 Batch 1 — Redirect Route Consolidation", () => {
  it("removes redundant redirect-only page modules and configures HTTP redirects in next.config.ts", () => {
    for (const rel of [
      "app/privacy/page.tsx",
      "app/terms/page.tsx",
      "app/cookies/page.tsx",
      "app/resume-review/page.tsx",
    ]) {
      assert.ok(
        !fs.existsSync(path.join(FRONTEND_DIR, rel)),
        `Expected redundant redirect route ${rel} to be removed`
      );
    }

    const configSrc = fs.readFileSync(path.join(FRONTEND_DIR, "next.config.ts"), "utf8");
    for (const [src, dest] of [
      ["/privacy", "/privacy-policy"],
      ["/terms", "/terms-conditions"],
      ["/cookies", "/cookie-policy"],
      ["/resume-review", "/career/resume-review"],
    ]) {
      assert.ok(configSrc.includes(`source: "${src}"`), `Missing redirect source ${src}`);
      assert.ok(configSrc.includes(`destination: "${dest}"`), `Missing redirect destination ${dest}`);
    }
  });
});
