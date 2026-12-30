import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeCardTargetScale,
  DEFAULT_ITEMS,
  resolveActiveAnchorIndex,
} from "@/components/landing/VerticalArcFlowSection";
import { SHOWCASE_FALLBACK_EVENTS } from "@/components/landing/LiveEventsShowcaseSection";
import {
  SKILLS_PATH_MILESTONES,
} from "@/components/career-path/CareerPathPageView";
import {
  ROADMAP_SHOWCASE_CARDS,
} from "@/components/career-path/RoadmapScrollShowcase";
import {
  COMPANY_TECH_STORIES_FALLBACK,
  mergeLiveCompanyChannels,
} from "@/components/landing/TechStoriesShowcaseSection";
import {
  computeInertialStep,
  normalizeWheelDelta,
} from "@/components/landing/DesktopInertialScroll";

const FRONTEND_DIR = process.cwd();

function readLandingFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

describe("Landing page smooth scroll reveal system", () => {
  it("provides SmoothReveal with exponential easing and reduced-motion accessibility fallback", () => {
    const src = readLandingFile("components/landing/SmoothReveal.tsx");
    assert.ok(src.includes("SMOOTH_EASE"), "SmoothReveal must export SMOOTH_EASE");
    assert.ok(src.includes("useReducedMotion"), "SmoothReveal must honor useReducedMotion");
    assert.ok(src.includes("whileInView"), "SmoothReveal must trigger via whileInView");
    assert.ok(src.includes("once"), "SmoothReveal must support once viewport reveal");
  });

  it("wires damped scroll-linked depth transforms into SkillsCatalystDesktopHero", () => {
    const heroSrc = readLandingFile("components/landing/SkillsCatalystDesktopHero.tsx");
    const cssSrc = readLandingFile("app/skills-landing.css");

    assert.ok(heroSrc.includes("useScroll"), "Hero must use useScroll for scroll-linked transitions");
    assert.ok(heroSrc.includes("useSpring"), "Hero must use useSpring for damped scroll response");
    assert.ok(heroSrc.includes("useTransform"), "Hero must derive scroll depth transforms");
    assert.ok(heroSrc.includes("useReducedMotion"), "Hero must disable scroll motion when reduced motion is requested");
    assert.ok(
      !heroSrc.includes("<StructuredCareerPathSection"),
      "Landing page must transition cleanly from Hero to Footer with the middle section removed"
    );
    assert.ok(
      heroSrc.includes("<VerticalArcFlowSection") &&
        heroSrc.includes("<LiveEventsShowcaseSection") &&
        heroSrc.includes("isPastHero"),
      "Landing page must render VerticalArcFlowSection and LiveEventsShowcaseSection below Hero and hide navbar past Hero"
    );
    assert.ok(
      cssSrc.includes("scNavFixedHeaderHidden"),
      "skills-landing.css must hide the floating landing navbar once past the Hero section"
    );
    assert.ok(
      cssSrc.includes("cubic-bezier(0.22, 1, 0.36, 1)"),
      "skills-landing.css must use smooth exponential ease-out timing"
    );
    assert.ok(
      cssSrc.includes("@media (prefers-reduced-motion: reduce)"),
      "skills-landing.css must guard fade-rise animations for reduced motion"
    );
  });

  it("reveals StructuredCareerPathSection smoothly on both desktop and mobile without scroll flicker", () => {
    const src = readLandingFile("components/landing/StructuredCareerPathSection.tsx");

    assert.ok(src.includes("once: true"), "Section reveal should stay visible after triggering");
    assert.ok(src.includes("SMOOTH_EASE"), "Section cards and paths should use SMOOTH_EASE");
    assert.ok(src.includes("SmoothReveal"), "Mobile career path stack must use SmoothReveal");
    assert.ok(src.includes("useReducedMotion"), "Section must immediately display for reduced-motion users");
  });

  it("reveals footer storyboard promptly and animates the extended directory grid on scroll", () => {
    const src = readLandingFile("components/landing/SkillsCatalystFooterSection.tsx");

    assert.ok(src.includes("extRef"), "Footer must observe extended directory section");
    assert.ok(src.includes("is-ext-in"), "Extended directory wrapper must toggle is-ext-in class");
    assert.ok(src.includes("ssf-ext-rise"), "Footer CSS must define ssf-ext-rise keyframes");
    assert.ok(
      src.includes("Math.pow(1 - p, 3)"),
      "Footer scroll progress must use cubic ease-out deceleration"
    );
    assert.ok(!src.includes("student pass"), "Footer platform address must not display student pass pricing");
    assert.ok(!src.includes("Verify Certificates"), "Footer TRUST & SUPPORT must not display Verify Certificates");
    assert.ok(!src.includes("Open-Source GitHub"), "Footer TRUST & SUPPORT must not display Open-Source GitHub");
  });

  it("renders split left pop-up text on black canvas alongside right stacked image cards with colored backdrops", () => {
    const src = readLandingFile("components/landing/VerticalArcFlowSection.tsx");
    assert.ok(src.includes('surfaceColor = "#000000"'), "Must use black background surfaceColor");
    assert.ok(src.includes("LEFT_POP_SPRING"), "Must define snappy spring pop-up physics from the left");
    assert.ok(
      src.includes("useScroll") &&
        src.includes("useTransform") &&
        src.includes("useMotionValueEvent") &&
        src.includes("lg:sticky") &&
        src.includes("overflow-x-clip") &&
        src.includes("resolveActiveAnchorIndex") &&
        src.includes("computeCardTargetScale"),
      "Must separate sticky left pop-up copy from right-side sticky stacked image cards driven by scroll"
    );
    assert.ok(src.includes("useReducedMotion"), "Must honor reduced motion preferences");
    assert.ok(src.includes("Your student command center"), "First card must showcase About our Dashboard copy");
    assert.ok(
      src.includes("left-popup-text-column") &&
        src.includes("AnimatePresence") &&
        src.includes("x: -56") &&
        src.includes('transformOrigin: "left center"') &&
        src.includes("ArrowUpRight"),
      "Left text must sit independently on the left and pop out from the left edge as you scroll"
    );

    assert.ok(computeCardTargetScale(0, 7) < computeCardTargetScale(5, 7), "Earlier covered cards must recede gently in scale behind newer cards");
    assert.strictEqual(computeCardTargetScale(6, 7), 1, "Final stacked card must hold full 1.0 scale");
    assert.strictEqual(
      resolveActiveAnchorIndex([100, 500, 900], 430),
      0,
      "Scroll before second card threshold keeps first item active"
    );
    assert.strictEqual(
      resolveActiveAnchorIndex([-300, 220, 680], 430),
      1,
      "Scroll crossing second anchor flips left pop-up copy to second item"
    );
    assert.ok(src.includes("isolate"), "Must isolate internal card z-index from floating header");
    assert.strictEqual(DEFAULT_ITEMS.length, 7, "Must render the 7 showcase screenshots");
    for (const item of DEFAULT_ITEMS) {
      assert.ok(item.src?.startsWith("/images/arc-showcase/"), "Each item must point to /images/arc-showcase/");
      const fileOnDisk = path.join(FRONTEND_DIR, "public", (item.src ?? "").replace(/^\//, ""));
      assert.ok(fs.existsSync(fileOnDisk), `Showcase image must exist on disk: ${fileOnDisk}`);
    }
  });

  it("choreographs LiveEventsShowcaseSection on dark charcoal with acid lime gradient and left-to-right event cards", () => {
    const src = readLandingFile("components/landing/LiveEventsShowcaseSection.tsx");
    assert.ok(src.includes("#121418"), "Outer background must use dark charcoal instead of white");
    assert.ok(src.includes("#D5FF38"), "Showcase container must use acid lime gradient palette");
    assert.ok(src.includes("useScroll") && src.includes("useSpring") && src.includes("useTransform"), "Section must drive smooth 4-stage scroll expansion, glide, and closing");
    assert.ok(src.includes("fetchStudentEvents") && src.includes("SHOWCASE_FALLBACK_EVENTS"), "Cards must render SkillsCatalyst events instead of third-party cards");
    assert.ok(src.includes("glideRightEndX"), "Event row must move from left to right on scroll");
    assert.ok(src.includes("useReducedMotion"), "Section must provide static reduced-motion layout");

    const appShellSrc = readLandingFile("components/AppShell.tsx");
    assert.ok(
      appShellSrc.includes("overflow-x-clip") &&
        !appShellSrc.includes("m-0 p-0 overflow-x-hidden"),
      "AppShell landing wrapper must use overflow-x-clip so position: sticky pins sections cleanly"
    );

    assert.ok(
      !src.includes("events_step") &&
        !src.includes("dsa_step") &&
        !src.includes("interview_step") &&
        !src.includes("/images/hub/projects.jpg"),
      "Event card fallback banners must not reuse UI onboarding screenshots or light-theme JPGs"
    );
    assert.ok(
      src.includes("bg-contain") && src.includes("blur-md"),
      "Event banner framing must pair ambient blurred cover with crisp uncropped foreground poster"
    );
    assert.ok(
      src.includes("useMotionTemplate") &&
        src.includes("clipPath") &&
        !src.includes("width: frameWidth"),
      "Event showcase must animate GPU clipPath and transform rather than CSS width/height layout reflow"
    );
    const arcSrc = readLandingFile("components/landing/VerticalArcFlowSection.tsx");
    assert.ok(
      !arcSrc.includes("card.style.width ="),
      "VerticalArcFlowSection draw loop must avoid per-frame style.width DOM writes"
    );
    assert.strictEqual(SHOWCASE_FALLBACK_EVENTS.length, 7, "Must provide 7 fallback event cards");
    for (const ev of SHOWCASE_FALLBACK_EVENTS) {
      assert.ok(ev.banner_url?.startsWith("/images/"), `Event banner must point to /images/: ${ev.id}`);
      const fileOnDisk = path.join(FRONTEND_DIR, "public", (ev.banner_url ?? "").replace(/^\//, ""));
      assert.ok(fs.existsSync(fileOnDisk), `Event banner asset must exist on disk: ${fileOnDisk}`);
    }
  });

  it("renders TechStoriesShowcaseSection with company FramerStory strip, interactive viewer, and local company assets", () => {
    const heroSrc = readLandingFile("components/landing/SkillsCatalystDesktopHero.tsx");
    const src = readLandingFile("components/landing/TechStoriesShowcaseSection.tsx");
    assert.ok(
      heroSrc.includes("<TechStoriesShowcaseSection"),
      "Landing page must mount TechStoriesShowcaseSection below LiveEventsShowcaseSection"
    );
    assert.ok(
      src.includes("requestAnimationFrame") &&
        src.includes("fetchStudentTechNews") &&
        src.includes("HOLD_TO_PAUSE_MS") &&
        src.includes("createPortal") &&
        src.includes("useScroll") &&
        src.includes('aria-label="Media carousel"') &&
        src.includes("sc-phonestack-chassis") &&
        src.includes("PhoneStackWingCard") &&
        src.includes("PhoneScreenSlide"),
      "Section must implement FramerStory RAF progress bars, hold-to-pause, portal modal, scroll-driven Titanium PhoneStack carousel, and live API hydration"
    );
    assert.strictEqual(COMPANY_TECH_STORIES_FALLBACK.length, 6, "Must showcase 6 major tech company channels");
    for (const ch of COMPANY_TECH_STORIES_FALLBACK) {
      assert.ok(ch.logoUrl.startsWith("/images/"), `Company logo must point to /images/: ${ch.companyName}`);
      const logoOnDisk = path.join(FRONTEND_DIR, "public", ch.logoUrl.replace(/^\//, ""));
      assert.ok(fs.existsSync(logoOnDisk), `Company logo asset must exist on disk: ${logoOnDisk}`);
      for (const slide of ch.items) {
        const coverOnDisk = path.join(FRONTEND_DIR, "public", slide.coverUrl.replace(/^\//, ""));
        assert.ok(fs.existsSync(coverOnDisk), `Story cover asset must exist on disk: ${coverOnDisk}`);
      }
    }

    const merged = mergeLiveCompanyChannels(COMPANY_TECH_STORIES_FALLBACK, [
      {
        id: "src-general",
        name: "General News",
        slug: "general-news",
        display_order: 1,
        is_active: true,
        stories: [
          {
            id: "story-gen",
            source_id: "src-general",
            title: "Non-company political headline",
            summary: "Should be filtered out of company section",
            content: "Ignored",
            status: "published",
            display_order: 1,
          },
        ],
      },
      {
        id: "src-openai",
        name: "OpenAi",
        slug: "openai",
        display_order: 1,
        is_active: true,
        stories: [
          {
            id: "story-live-oai",
            source_id: "src-openai",
            title: "OpenAI Ships Live Engineering Release",
            summary: "Live company release summary",
            content: "Details",
            status: "published",
            display_order: 1,
          },
        ],
      },
    ]);
    assert.ok(
      !merged.some((m) => m.companyName.toLowerCase() === "general news"),
      "Must exclude non-company feeds from the company showcase"
    );
    const openAiMerged = merged.find((m) => m.companyName === "OpenAI");
    assert.ok(openAiMerged, "Must normalize source alias OpenAi -> OpenAI");
    assert.strictEqual(openAiMerged?.items[0]?.ctaLink, "/tech-news/story-live-oai");
  });

  it("wires Career Path top navbar item to flat dark-charcoal /career-path page with acid-lime path lines and zero glow/glass", () => {
    const heroNavSrc = readLandingFile("components/landing/SkillsCatalystDesktopHero.tsx");
    const subNavSrc = readLandingFile("components/landing/LandingNavbar.tsx");
    const mobNavSrc = readLandingFile("components/landing/LandingKineticMobileNav.tsx");
    const middlewareSrc = readLandingFile("lib/supabase/middleware.ts");
    const authSrc = readLandingFile("lib/auth.tsx");
    const appShellSrc = readLandingFile("components/AppShell.tsx");
    const viewSrc = readLandingFile("components/career-path/CareerPathPageView.tsx");
    const pageSrc = readLandingFile("app/career-path/page.tsx");

    for (const nav of [heroNavSrc, subNavSrc, mobNavSrc]) {
      assert.ok(
        nav.includes('"/career-path"'),
        "Navigation component must route Career Path presses to /career-path"
      );
    }
    assert.ok(
      middlewareSrc.includes('pathname === "/career" || pathname.startsWith("/career/")'),
      "Supabase middleware must not treat /career-path as a protected /career/* route"
    );
    assert.ok(
      authSrc.includes("isCareerPathPage") && authSrc.includes('pathname === "/career-path"'),
      "Client AuthProvider must treat /career-path as public so guests are not redirected to /login"
    );
    assert.ok(
      appShellSrc.includes("isCareerPathPage"),
      "AppShell must render /career-path in the public dark-charcoal chrome layout"
    );
    assert.ok(
      pageSrc.includes("flatCharcoal={true}") && pageSrc.includes("#121418"),
      "CareerPathPage must render flat charcoal LandingNavbar without glass pill"
    );
    assert.ok(
      viewSrc.includes("#121418") &&
        viewSrc.includes("#D5FF38") &&
        viewSrc.includes("pathLength") &&
        viewSrc.includes("useScroll") &&
        viewSrc.includes("useSpring") &&
        viewSrc.includes("useMotionValueEvent") &&
        viewSrc.includes("[0, 1.02, 1.02]") &&
        viewSrc.includes("RoadmapScrollShowcase") &&
        !viewSrc.includes("backdrop-blur") &&
        !viewSrc.includes("drop-shadow") &&
        !viewSrc.includes("Snappie") &&
        !viewSrc.includes("Pick a career path. We guide every step."),
      "CareerPathPageView must scroll-fill original SkillsCatalyst content and mount RoadmapScrollShowcase in dark charcoal + acid lime without glow, glass, or copied text"
    );
    assert.strictEqual(SKILLS_PATH_MILESTONES.length, 7, "Career path route must render 7 SkillsCatalyst milestones");

    const roadmapSrc = readLandingFile("components/career-path/RoadmapScrollShowcase.tsx");
    assert.ok(
      roadmapSrc.includes("clipPath") &&
        roadmapSrc.includes("useMotionTemplate") &&
        roadmapSrc.includes("useScroll") &&
        roadmapSrc.includes("useSpring") &&
        roadmapSrc.includes("#121418") &&
        roadmapSrc.includes("#D5FF38") &&
        !roadmapSrc.includes("backdrop-blur") &&
        !roadmapSrc.includes("drop-shadow") &&
        !roadmapSrc.includes("Explore hackathons") &&
        !roadmapSrc.includes("win big prizes") &&
        !roadmapSrc.includes("INDIA GOT SPOT") &&
        !roadmapSrc.includes("Web Design") &&
        !roadmapSrc.includes("Custom Website Design"),
      "RoadmapScrollShowcase must use GPU clipPath choreography, original SkillsCatalyst roadmap copy, dark charcoal + acid lime palette, and zero glow/glass"
    );
    assert.ok(ROADMAP_SHOWCASE_CARDS.length >= 7, "RoadmapScrollShowcase must provide all 7 roadmap cards");
    assert.ok(
      roadmapSrc.includes("ROADMAP_SHOWCASE_CARDS.map") && roadmapSrc.includes("finalExitShift"),
      "RoadmapScrollShowcase must animate and exit all roadmap cards across the full scroll sequence"
    );
    for (const card of ROADMAP_SHOWCASE_CARDS) {
      const publicPath = path.join(FRONTEND_DIR, "public", card.imageUrl.replace(/^\/+/, ""));
      assert.ok(fs.existsSync(publicPath), `Missing roadmap showcase asset: ${publicPath}`);
    }
  });

  it("mounts LandingHeroStage with rising mobile dashboard phone, left/right pop-in feature cards, and acid lime on black atmosphere", () => {
    const heroSrc = readLandingFile("components/landing/SkillsCatalystDesktopHero.tsx");
    const stageSrc = readLandingFile("components/landing/LandingHeroStage.tsx");
    const cssSrc = readLandingFile("app/skills-landing.css");

    assert.ok(
      heroSrc.includes("<LandingHeroStage") &&
        heroSrc.includes("scHeroAcidLimeAtmosphere") &&
        heroSrc.includes("scHeroBottomWash"),
      "SkillsCatalystDesktopHero must render LandingHeroStage over acid-lime atmosphere with bottom wash"
    );
    assert.ok(
      stageSrc.includes("/images/landing/mobile-dashboard-hero.jpg") &&
        stageSrc.includes("Hackathons") &&
        stageSrc.includes("Scholarships") &&
        stageSrc.includes("Interview Preparation"),
      "LandingHeroStage must showcase the mobile dashboard inside the phone alongside Hackathons, Scholarships, and Interview Preparation cards"
    );
    assert.ok(
      stageSrc.includes("y: 118") &&
        stageSrc.includes("x: -210, y: -70") &&
        stageSrc.includes("x: 205, y: -250") &&
        stageSrc.includes("ONEFIN_CARD_SPRING") &&
        stageSrc.includes("ONEFIN_PHONE_SPRING"),
      "LandingHeroStage must match the reference snappy spring entrance: phone rising from bottom and cards rushing down-inward from top-left and top-right"
    );
    const cardBlock =
      cssSrc.split("/* Obsidian-Glass Pop-In Cards")[1]?.split("/* Smooth Black Gradient")[0] ?? "";
    assert.ok(
      cardBlock.length > 0 && !cardBlock.includes("213, 255, 56"),
      "Floating hero cards must use neutral borders rather than acid lime borders"
    );
    assert.ok(
      cssSrc.includes(".scHeroAcidLimeAtmosphere") &&
        cssSrc.includes("rgba(213, 255, 56") &&
        !cssSrc.includes("rgba(168, 85, 247, 0.25);"),
      "Hero backdrop must use Acid Lime gradients on pure black instead of purple/violet glow"
    );

    const mobileDashAsset = path.join(FRONTEND_DIR, "public", "images", "landing", "mobile-dashboard-hero.jpg");
    assert.ok(fs.existsSync(mobileDashAsset), `Missing mobile dashboard hero image on disk: ${mobileDashAsset}`);
  });

  it("provides desktop-only inertial smooth wheel scrolling wired into SkillsCatalystLanding", () => {
    const landingSrc = readLandingFile("components/landing/SkillsCatalystLanding.tsx");
    const scrollSrc = readLandingFile("components/landing/DesktopInertialScroll.tsx");

    assert.ok(
      landingSrc.includes("<DesktopInertialScroll"),
      "SkillsCatalystLanding must mount DesktopInertialScroll"
    );
    assert.ok(
      scrollSrc.includes("min-width: 1024px") &&
        scrollSrc.includes("any-pointer: fine") &&
        scrollSrc.includes("prefers-reduced-motion: reduce"),
      "DesktopInertialScroll must only activate on desktop fine pointers and respect reduced motion"
    );

    assert.strictEqual(normalizeWheelDelta(100, 0, 900), 100);
    assert.strictEqual(normalizeWheelDelta(3, 1, 900), 108);
    assert.strictEqual(normalizeWheelDelta(1, 2, 1000), 850);

    const step = computeInertialStep(0, 500, 1 / 60);
    assert.ok(step.nextY > 0 && step.nextY < 500 && !step.settled);

    const settled = computeInertialStep(499.9, 500, 1 / 60);
    assert.strictEqual(settled.nextY, 500);
    assert.strictEqual(settled.settled, true);
  });
});
