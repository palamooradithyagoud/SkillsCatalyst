import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Mobile Full-Bleed Event Hero Section", () => {
  it("verifies EventHeroCard implements editorial mobile hero while preserving desktop card", () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, "../components/EventHeroCard.tsx"),
      "utf-8"
    );

    assert.ok(src.includes("MobileEventHero"), "EventHeroCard must define MobileEventHero");
    assert.ok(src.includes("sticky top-0"), "MobileEventHero must stick at top while content sheet rises over it");
    assert.ok(src.includes("mobile_banner_url"), "EventHeroCard must wire optional dedicated mobile_banner_url");
    assert.ok(src.includes("absolute inset-0 z-0"), "MobileEventHero must render dedicated mobile banners full-bleed edge-to-edge");
    assert.ok(src.includes("aspect-[2.55/1]"), "MobileEventHero must fall back to uncropped 2.55:1 aspect for desktop banners");
    assert.ok(src.includes("md:hidden"), "MobileEventHero must target mobile viewports");
    assert.ok(src.includes("hidden md:block"), "EventHeroCard must preserve desktop layout");
    assert.ok(src.includes('role="tablist"'), "MobileEventHero must render centered pagination dots when multiple events exist");
  });

  it("verifies AppShell, MobileNav, and dashboard page align full-bleed hero with curved sheet", () => {
    const appShellSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/AppShell.tsx"),
      "utf-8"
    );
    const mobileNavSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/MobileNav.tsx"),
      "utf-8"
    );
    const dashboardSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/dashboard/page.tsx"),
      "utf-8"
    );

    assert.ok(
      appShellSrc.includes("pt-0 md:pt-8") && appShellSrc.includes("overflow-x-clip"),
      "AppShell must remove mobile top padding and use overflow-x-clip on /dashboard for sticky top hero"
    );
    assert.ok(
      mobileNavSrc.includes("isOverlayHeader"),
      "MobileNav must use transparent overlay header over mobile hero before scroll"
    );
    assert.ok(
      !mobileNavSrc.includes("backdrop-blur"),
      "MobileNav must remove frosted glass nav backdrop-blur and keep header open/clean"
    );
    assert.ok(
      mobileNavSrc.includes("isDockedHeroHeader"),
      "MobileNav must collapse Event Hero into a centered navbar pill when scrolled down"
    );
    assert.ok(
      mobileNavSrc.includes("docked-header-corner-left") &&
        mobileNavSrc.includes("docked-header-corner-right") &&
        !mobileNavSrc.includes("rounded-t-[20px] bg-white dark:bg-black"),
      "MobileNav must render transparent-centered 24px concave corner arches below docked header without an opaque strip"
    );
    assert.ok(
      mobileNavSrc.includes("dashboard-active-event-change"),
      "MobileNav and EventHeroCard must sync active event slide for the scrolled header pill"
    );
    const dockedDeclIdx = mobileNavSrc.indexOf("const dockedEvent =");
    const pillInnerIdx = mobileNavSrc.indexOf("const dockedPillInner =");
    assert.ok(
      dockedDeclIdx !== -1 && pillInnerIdx !== -1 && pillInnerIdx > dockedDeclIdx,
      "MobileNav must declare dockedPillInner only after dockedEvent is initialized"
    );
    assert.ok(
      !mobileNavSrc.includes("<SkillsCatalystLogo"),
      "MobileNav top navbar must remove SkillsCatalystLogo"
    );
    const profileIdx = mobileNavSrc.indexOf('aria-label="User Profile"');
    const centerPillIdx = mobileNavSrc.indexOf("docked-event-pill");
    const notifIdx = mobileNavSrc.indexOf('id="mobile-notifications-button"');
    assert.ok(
      profileIdx !== -1 && centerPillIdx !== -1 && notifIdx !== -1 && profileIdx < centerPillIdx && centerPillIdx < notifIdx,
      "MobileNav must place User Profile button on left and notification button on right"
    );
    assert.ok(
      dashboardSrc.includes("rounded-t-[24px]") && dashboardSrc.includes("-mt-6"),
      "Dashboard page must transition below mobile hero with curved overlapping top sheet"
    );
  });
});
