import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PRICING_PLANS_CONFIG } from "@/components/pricing/SkillsCatalystPricingSection";

const FRONTEND_DIR = process.cwd();

function readPricingFile(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

describe("Pricing page Acid Lime theme, pricing tiers, spacing, and smooth scroll", () => {
  const pageSrc = readPricingFile("app/pricing/page.tsx");
  const sectionSrc = readPricingFile("components/pricing/SkillsCatalystPricingSection.tsx");

  it("configures clean monthly (99) and 3 months (250) canonical pricing without crossed-out strikethrough text", () => {
    assert.deepEqual(PRICING_PLANS_CONFIG, {
      monthly: {
        price: 99,
      },
      threeMonths: {
        price: 250,
      },
    });
    assert.ok(!sectionSrc.includes("line-through"), "Pricing section must not display crossed-out strikethrough pricing");
    assert.ok(!sectionSrc.includes("originalPrice"), "Pricing section must not include crossed-out originalPrice values");
  });

  it("removes all blue accents and glow shadows/blurs across the pricing page and section", () => {
    const blueClassRe = /\b(bg|text|border|from|via|to|ring|shadow)-blue-/;
    assert.strictEqual(pageSrc.match(blueClassRe), null, "PricingPage must not contain Tailwind blue-* classes");
    assert.strictEqual(sectionSrc.match(blueClassRe), null, "SkillsCatalystPricingSection must not contain Tailwind blue-* classes");
    assert.ok(!pageSrc.includes("radial-gradient"), "PricingPage must not render top radial-gradient glow");
    assert.ok(!sectionSrc.includes("TimelineContent"), "SkillsCatalystPricingSection must not use blurry TimelineContent");
    assert.ok(!sectionSrc.includes("shadow-blue"), "SkillsCatalystPricingSection must not have blue glow shadows");
    assert.ok(!sectionSrc.includes("shadow-sm shadow-black"), "PricingSwitch indicator must not render dark glow shadow");
  });

  it("uses Acid Lime (#D5FF38) with dark charcoal ink (#121418) for checks and purchase CTA", () => {
    const acidMatches = sectionSrc.match(/#D5FF38/g) || [];
    assert.ok(acidMatches.length >= 2, `Expected #D5FF38 for feature checks and Purchase button, found ${acidMatches.length}`);
    assert.ok(sectionSrc.includes("#121418"), "Expected #121418 dark charcoal ink on Acid Lime controls");
  });

  it("adds generous top spacing below the floating navbar and enables smooth scroll behavior", () => {
    assert.ok(pageSrc.includes("pt-36"), "Expected generous pt-36 top spacing in app/pricing/page.tsx");
    assert.ok(pageSrc.includes("scroll-smooth"), "Expected scroll-smooth container in app/pricing/page.tsx");
    assert.ok(sectionSrc.includes("SmoothReveal"), "Expected SmoothReveal staggered scroll reveals");
    assert.ok(sectionSrc.includes("scrollBehavior"), "Expected smooth scrollBehavior effect on PricingSection");
    assert.ok(sectionSrc.includes("useReducedMotion"), "Expected useReducedMotion accessibility handling");
  });
});
