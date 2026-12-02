import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeVerticalArcLayout,
  DEFAULT_ITEMS,
} from "@/components/landing/VerticalArcFlowSection";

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
      heroSrc.includes("<VerticalArcFlowSection") && heroSrc.includes("isPastHero"),
      "Landing page must render VerticalArcFlowSection below Hero and hide navbar past Hero"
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
  });

  it("rotates Hyperiux Arc Flow carousel 90deg anticlockwise along the right edge on a black background", () => {
    const src = readLandingFile("components/landing/VerticalArcFlowSection.tsx");
    assert.ok(src.includes('surfaceColor = "#000000"'), "Must use black background surfaceColor");
    assert.ok(src.includes("gsap.ticker.add"), "Must drive smooth inertia physics via GSAP ticker");
    assert.ok(src.includes("STAGGER_LAG_STRENGTH = 0.85"), "Must preserve Hyperiux ripple follow lag");
    assert.ok(src.includes("prefers-reduced-motion: reduce"), "Must honor reduced motion preferences");
    assert.ok(src.includes("Your student command center"), "Left editorial block must showcase About our Dashboard copy by default");
    assert.ok(src.includes("scrollToItem"), "Module selector tabs must rotate carousel to chosen screenshot");
    assert.ok(
      src.includes("AnimatePresence") && src.includes("SMOOTH_EASE") && src.includes("x: -44"),
      "Left editorial copy must slide in smoothly from the left on scroll and module switches"
    );

    const layout = computeVerticalArcLayout(1440, 900);
    assert.ok(layout.centerX > 1440, "Off-stage circle center must sit to the right edge so the arc leaves the left empty");
    assert.strictEqual(layout.centerY, 450, "Vertical arc must be centered along the right edge height");
    assert.ok(layout.cardLength > layout.cardThickness, "Rotated 90deg card span along X must exceed vertical thickness");
    assert.ok(layout.radius >= layout.cardThickness * 4.19, "Must preserve 4.2x wheel curvature ratio");
    assert.ok(src.includes("isolate"), "Must isolate internal card z-index from floating header");
    assert.strictEqual(DEFAULT_ITEMS.length, 7, "Must render the 7 showcase screenshots");
    for (const item of DEFAULT_ITEMS) {
      assert.ok(item.src?.startsWith("/images/arc-showcase/"), "Each item must point to /images/arc-showcase/");
      const fileOnDisk = path.join(FRONTEND_DIR, "public", (item.src ?? "").replace(/^\//, ""));
      assert.ok(fs.existsSync(fileOnDisk), `Showcase image must exist on disk: ${fileOnDisk}`);
    }
  });
});
