import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(CURRENT_DIR, "..");

describe("Sidebar direct routing for Aptitude, Reasoning, and Verbal Ability", () => {
  it("points Sidebar Aptitude, Reasoning, and Verbal Ability directly to dedicated routes instead of /career?prep=", () => {
    const sidebarSrc = fs.readFileSync(path.join(FRONTEND_DIR, "components", "Sidebar.tsx"), "utf-8");

    assert.match(sidebarSrc, /id:\s*"aptitude",[\s\S]*?href:\s*"\/career\/aptitude"/);
    assert.match(sidebarSrc, /id:\s*"reasoning",[\s\S]*?href:\s*"\/career\/reasoning"/);
    assert.match(sidebarSrc, /id:\s*"verbal-ability",[\s\S]*?href:\s*"\/career\/verbal-ability"/);
    assert.doesNotMatch(sidebarSrc, /href:\s*"\/career\?prep=aptitude"/);
    assert.doesNotMatch(sidebarSrc, /href:\s*"\/career\?prep=reasoning"/);
    assert.doesNotMatch(sidebarSrc, /href:\s*"\/career\?prep=verbal"/);

    assert.match(sidebarSrc, /pathname\.startsWith\("\/career\/aptitude"\)/);
    assert.match(sidebarSrc, /pathname\.startsWith\("\/career\/reasoning"\)/);
    assert.match(sidebarSrc, /pathname\.startsWith\("\/career\/verbal-ability"\)/);
  });

  it("provisions dedicated Next.js App Router pages for Aptitude, Reasoning, and Verbal Ability", () => {
    const routes = [
      ["app/career/aptitude/page.tsx", 'category="Quantitative Aptitude"'],
      ["app/career/reasoning/page.tsx", 'category="Logical Reasoning"'],
      ["app/career/verbal-ability/page.tsx", 'category="Verbal Ability"'],
    ] as const;

    for (const [relPath, expectedProp] of routes) {
      const fullPath = path.join(FRONTEND_DIR, relPath);
      assert.ok(fs.existsSync(fullPath), `${relPath} must exist`);
      const content = fs.readFileSync(fullPath, "utf-8");
      assert.ok(content.includes(expectedProp), `${relPath} must render ${expectedProp}`);
    }
  });

  it("renders dedicated category pages inline without covering the Sidebar and redirects legacy ?prep= params", () => {
    const wrapperSrc = fs.readFileSync(
      path.join(FRONTEND_DIR, "components", "career", "CareerCategoryPrepPage.tsx"),
      "utf-8"
    );
    assert.ok(wrapperSrc.includes("embedded={true}"));

    const modalSrc = fs.readFileSync(
      path.join(FRONTEND_DIR, "components", "PlacementPrepModal.tsx"),
      "utf-8"
    );
    assert.ok(modalSrc.includes("const renderAsEmbeddedPage = Boolean(embedded && !selectedTopic);"));

    const careerSrc = fs.readFileSync(
      path.join(FRONTEND_DIR, "app", "career", "page.tsx"),
      "utf-8"
    );
    assert.ok(careerSrc.includes('router.replace("/career/aptitude")'));
    assert.ok(careerSrc.includes('router.replace("/career/reasoning")'));
    assert.ok(careerSrc.includes('router.replace("/career/verbal-ability")'));
  });
});
