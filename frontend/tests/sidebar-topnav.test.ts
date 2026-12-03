import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_DIR = process.cwd();

function readFrontendFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

describe("TopNavbar brand-only header & persistently expanded Sidebar", () => {
  const topNavSrc = readFrontendFile("components/TopNavbar.tsx");
  const sidebarSrc = readFrontendFile("components/Sidebar.tsx");

  it("removes workspace dropdown options (Personal Sandbox, Interview Prep) and blue #5227FF accents from TopNavbar", () => {
    assert.ok(!topNavSrc.includes("Personal Sandbox"), "TopNavbar must not show Personal Sandbox workspace option");
    assert.ok(!topNavSrc.includes("Interview Prep"), "TopNavbar must not show Interview Prep workspace option");
    assert.ok(!topNavSrc.includes("Workspaces"), "TopNavbar must not render Workspaces switcher menu");
    assert.ok(!topNavSrc.includes("#5227FF"), "TopNavbar must not use blue/indigo #5227FF accent");
    assert.ok(topNavSrc.includes("SkillsCatalyst"), "TopNavbar must render SkillsCatalyst brand header");
    assert.ok(topNavSrc.includes('href="/dashboard"'), "SkillsCatalyst header must link cleanly to /dashboard");
  });

  it("keeps desktop Sidebar persistently open at 240px without collapsing on mouseleave", () => {
    assert.ok(sidebarSrc.includes("w-[240px]"), "Sidebar must maintain 240px expanded desktop width");
    assert.ok(!sidebarSrc.includes('"60px"'), "Sidebar must not collapse to 60px icon strip");
    assert.ok(!sidebarSrc.includes("onMouseLeave"), "Sidebar must not auto-collapse on mouseleave");
    assert.ok(sidebarSrc.includes("open={true}"), "SidebarProvider must stay open");
  });
});
