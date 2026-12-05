import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import DashboardMobileDock from "@/components/dashboard/DashboardMobileDock";

describe("Dashboard Mobile Dock (Capsule + FAB) Suite", () => {
  it("verifies DashboardMobileDock exists and is a valid React component", () => {
    assert.ok(DashboardMobileDock, "DashboardMobileDock must be exported");
    assert.strictEqual(typeof DashboardMobileDock, "function", "DashboardMobileDock must be a component function");
  });

  it("verifies DashboardMobileDock source implements capsule pill with Catalog (linking to Roadmaps) & Explore, and acid lime FAB", () => {
    const dockPath = path.join(process.cwd(), "components", "dashboard", "DashboardMobileDock.tsx");
    assert.ok(fs.existsSync(dockPath), "DashboardMobileDock.tsx must exist on disk");
    const content = fs.readFileSync(dockPath, "utf-8");

    // Must define core navigation items for SkillsCatalyst: Home, SkillBits, Catalog -> /roadmaps, Explore
    assert.ok(content.includes("/dashboard"), "Must link to /dashboard (Home)");
    assert.ok(content.includes("/skillbits"), "Must link to /skillbits (SkillBits)");
    assert.ok(content.includes('name: "Catalog"'), "Must display Catalog instead of Career in the dock");
    assert.ok(content.includes("CatalogIcon"), "Must use the custom CatalogIcon grid+star icon");
    assert.ok(content.includes('url: "/roadmaps"'), "Catalog must route directly to /roadmaps first");
    assert.ok(content.includes("/explore"), "Must link to /explore (Explore)");

    // CatalogIcon must use clean white/currentColor outline strokes only (3 rounded squares + 4-point star, zero purple fill)
    const catalogIconPath = path.join(process.cwd(), "components", "icons", "CatalogIcon.tsx");
    const catalogIconSrc = fs.readFileSync(catalogIconPath, "utf-8");
    assert.ok(catalogIconSrc.includes('fill="none"'), "CatalogIcon must use outline strokes only");
    assert.ok(catalogIconSrc.includes("<rect"), "CatalogIcon must render the 3 rounded squares");
    assert.ok(catalogIconSrc.includes("17.5 13.7"), "CatalogIcon must render the 4-point star");
    assert.ok(!catalogIconSrc.includes("#9333EA") && !catalogIconSrc.includes("#A855F7") && !catalogIconSrc.includes("#7C3AED"), "CatalogIcon must not use purple fills");

    // Must render vertical icon + label layout with acid lime active highlight (#D5FF38), zero pink
    assert.ok(content.includes("#D5FF38"), "Must highlight active item in acid lime #D5FF38");
    assert.ok(!content.includes("#ee11bd"), "Must remove pink color #ee11bd completely");
    assert.ok(content.includes("backdrop-blur-2xl"), "Must use glassmorphism blur backdrop-blur-2xl");
    assert.ok(content.includes("bg-black/"), "Must use transparent blur glass background");
    assert.ok(content.includes("flex-col"), "Must stack icon on top and label underneath");
    assert.ok(content.includes("{item.name}"), "Must render labels underneath each item");

    // Must define Career Companion bottom sheet & 2x2 quick actions grid
    assert.ok(content.includes("Your Career"), "Must display Your Career headline in bottom sheet");
    assert.ok(content.includes("Companion"), "Must display Companion highlighted headline in bottom sheet");
    assert.ok(content.includes("Learn • Plan • Apply • Grow"), "Must display Career Companion subtitle");
    assert.ok(content.includes("bg-[#161822]"), "Must style Career Companion card in dark charcoal");
    assert.ok(content.includes("rgba(196,181,253"), "Must include left-side lilac gradient on Career Companion card");
    assert.ok(content.includes("companionLilacBrush"), "Must use lilac gradient brush highlight behind Companion text");
    assert.ok(content.includes("min-h-[60dvh]"), "Must size the Quick Actions bottom sheet generously");
    assert.ok(!content.includes("ArrowRight"), "Must omit arrow buttons from action cards");
    assert.ok(!content.includes("Briefcase"), "Must remove top-left briefcase header badge");
    assert.ok(content.includes("/images/career-companion-girl.png"), "Must render girl companion illustration asset");
    assert.ok(
      fs.existsSync(path.join(process.cwd(), "public", "images", "career-companion-girl.png")),
      "career-companion-girl.png asset must exist in public/images"
    );
    assert.ok(
      content.includes("<motion.img") && content.includes("useReducedMotion"),
      "Companion illustration must animate with Framer Motion pop-up + continuous motion and honor reduced motion"
    );
    assert.ok(content.includes("/ai-mentor"), "Must support AI Mentor quick action");
    assert.ok(content.includes("/tasks"), "Must support To-Do List quick action");
    assert.ok(content.includes('title: "Jobs"') && content.includes("comingSoon: true"), "Jobs card must trigger Coming Soon state");
    assert.ok(
      content.includes('title: "Internships"') && content.includes("comingSoon: true"),
      "Internships card must trigger Coming Soon state"
    );
    assert.ok(content.includes("Coming Soon"), "Must display Coming Soon feedback when Jobs or Internships is pressed");
    assert.ok(!content.includes("Get personalized guidance, anytime"), "Must keep only card names without long subtitles");
    assert.ok(!content.includes("Plan, track and get things done"), "Must keep only card names without long subtitles");
    assert.ok(!content.includes("Explore job openings"), "Must keep only card names without long subtitles");
    assert.ok(!content.includes("Find the right internships"), "Must keep only card names without long subtitles");
    assert.ok(!content.includes("Sparkles"), "Must not use flower/sparkles icon in Quick Actions header");

    // Acid lime FAB without glow effect
    assert.ok(content.includes("#D5FF38"), "Must use acid lime color #D5FF38 for FAB button");
    assert.ok(content.includes("text-black"), "Must use black icon on acid lime button");
    assert.ok(!content.includes("rgba(255,66,66"), "Must not use coral red glow");
    assert.ok(content.includes("md:hidden"), "Must be hidden on desktop views");
  });

  it("verifies MobileNav renders modern DashboardMobileDock and has completely removed old NavBar", () => {
    const mobileNavPath = path.join(process.cwd(), "components", "MobileNav.tsx");
    assert.ok(fs.existsSync(mobileNavPath), "MobileNav.tsx must exist on disk");
    const content = fs.readFileSync(mobileNavPath, "utf-8");

    assert.ok(content.includes("DashboardMobileDock"), "MobileNav must import DashboardMobileDock");
    assert.ok(!content.includes("<NavBar"), "MobileNav must completely remove old NavBar");
    assert.ok(!content.includes("tubelight-navbar"), "MobileNav must not import old tubelight-navbar");
    assert.ok(content.includes("<DashboardMobileDock"), "MobileNav must render modern DashboardMobileDock");
    assert.ok(content.includes('pathname.startsWith("/tasks")'), "MobileNav must hide dock and show Back instead of logo on /tasks");
    assert.ok(content.includes('data-testid="tasks-mobile-back-btn"'), "MobileNav must render back button when on /tasks");
  });
});
