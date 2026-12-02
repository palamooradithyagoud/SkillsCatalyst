import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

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
});
