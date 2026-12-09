import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import GoProPage from "@/app/pro/page";

const FRONTEND_DIR = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf8");
}

const MOCK_ROUTER = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: () => {},
  prefetch: async () => {},
};

describe("Dedicated /pro Go PRO Page & Navigation Flow", () => {
  it("stores the transparent penguin scene PNG in public/images/pro", () => {
    const assetPath = path.join(
      FRONTEND_DIR,
      "public",
      "images",
      "pro",
      "go-pro-penguin-scene.png"
    );
    assert.ok(fs.existsSync(assetPath), `Expected PNG illustration at ${assetPath}`);
    assert.ok(fs.statSync(assetPath).size > 100_000, "Illustration PNG must be non-empty");
  });

  it("wires Buy PRO context and UI triggers directly to /pro instead of the 3-card modal", () => {
    const ctxSrc = readSrc("contexts/PricingModalContext.tsx");
    const appShellSrc = readSrc("components/AppShell.tsx");
    const metricSrc = readSrc("components/MetricCards.tsx");
    const proSrc = readSrc("app/pro/page.tsx");

    assert.ok(ctxSrc.includes('router.push("/pro")'), "openPricingModal must navigate to /pro");
    assert.ok(appShellSrc.includes("isProPage"), "AppShell must recognize /pro chromeless dark shell");
    assert.ok(
      !metricSrc.includes("<PricingModal") && metricSrc.includes('router.push("/pro")'),
      "MetricCards Buy PRO trigger must route to /pro instead of mounting PricingModal"
    );
    const trendingSection = metricSrc.slice(metricSrc.indexOf("Trending Skills"));
    assert.ok(
      !trendingSection.includes("#7c3aed") &&
        !trendingSection.includes("purple-") &&
        !trendingSection.includes("group-hover:text-"),
      "Trending Skills section must not apply purple accents or change text color on hover"
    );
    assert.ok(proSrc.includes("createPaymentOrder") && proSrc.includes("validateCoupon"), "/pro must preserve real PhonePe checkout and coupon validation");
    assert.ok(proSrc.includes("useReducedMotion"), "/pro must honor prefers-reduced-motion");
    assert.ok(!proSrc.includes("SkillsCatalystLogo") && !proSrc.includes("logo_black_v2") && !proSrc.includes("logo_white_v2"), "/pro must not render SkillsCatalyst logo images");
    assert.ok(proSrc.includes("-rotate-[7deg]") && proSrc.includes("top-[85%]"), "/pro ticket must lock flush beneath penguin flippers at -7deg");
    assert.ok(
      proSrc.includes("pro-checkout-sheet") &&
        proSrc.includes("SAVINGS CORNER") &&
        proSrc.includes("BILL DETAILS") &&
        proSrc.includes("View PRO details") &&
        proSrc.includes("Subscribe Now"),
      "/pro checkout must render the order-summary checkout layout (Plan summary, SAVINGS CORNER, BILL DETAILS, Subscribe Now)"
    );
    assert.ok(!proSrc.includes("213,255,56"), "/pro must not render Acid Lime glow box-shadows");
    assert.ok(
      proSrc.includes('layoutId="pro-billing-pill"') &&
        proSrc.includes("billingDirection") &&
        proSrc.includes("AnimatePresence"),
      "/pro must animate billing pill slide, ticket tilt/slide, and offer stamp on switch"
    );
    assert.ok(
      proSrc.includes("PRICING_PLANS_CONFIG") &&
        proSrc.includes("monthlyOriginalPrice") &&
        proSrc.includes("threeMonthsOriginalPrice"),
      "/pro must wire canonical compare-at original prices and discount labels into both ticket and checkout sheet"
    );
    assert.ok(
      proSrc.includes("non-refundable") && !/7-day|money-back/i.test(proSrc),
      "/pro must state the no-refund policy without 7-day refund claims"
    );
    for (const rel of [
      "app/pricing/page.tsx",
      "components/pricing/PricingCards.tsx",
      "components/pricing/SkillsCatalystPricingSection.tsx",
      "components/PricingModal.tsx",
      "app/support/page.tsx",
      "app/terms-conditions/page.tsx",
      "app/about/page.tsx",
    ]) {
      const content = readSrc(rel);
      assert.ok(
        !/7-day\s+(money-back|refund)|money-back guarantee/i.test(content),
        `${rel} must not contain removed 7-day refund or money-back guarantee claims`
      );
    }
  });

  it("renders GoProPage SSR markup matching poster structure, real pricing, and uploaded PNG", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const html = renderToStaticMarkup(
      React.createElement(
        AppRouterContext.Provider,
        { value: MOCK_ROUTER as unknown as React.ContextType<typeof AppRouterContext> },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(GoProPage)
        )
      )
    );

    assert.ok(html.includes('data-testid="go-pro-page"'), "Root /pro container must render");
    assert.ok(html.includes("go-pro-penguin-scene.png"), "/pro must render the uploaded penguin PNG artwork");
    assert.ok(html.includes("One plan for your"), "/pro must render the tagline");
    assert.ok(
      html.includes("SkillBits") &&
        html.includes("Complete Placement Prep") &&
        html.includes("All Roadmaps") &&
        html.includes("Unlimited Learning Videos") &&
        html.includes("AI Mentor Pro"),
      "/pro must render all 5 PRO Benefits"
    );
    assert.ok(html.includes("Continue"), "/pro big price card must render Continue CTA inside the card");
    assert.ok(!html.includes("Upgrade to PRO"), "/pro must remove the separate Upgrade to PRO button");
    assert.ok(html.includes("1 Month") && html.includes("3 Months"), "/pro must offer 1 Month and 3 Months canonical options");
    assert.ok(html.includes("₹499"), "/pro monthly ticket must show crossed-out ₹499 original price");
    assert.ok(html.includes("70% OFF"), "/pro monthly ticket must show 70% OFF discount badge");
    assert.ok(html.includes("₹149") && html.includes("₹400"), "/pro must show ₹149 monthly and ₹400 3-month prices");
    assert.ok(
      html.indexOf("AI Mentor Pro") < html.indexOf('role="tablist"') &&
        html.indexOf('role="tablist"') < html.indexOf("pro-ticket-discount-badge"),
      "/pro plan duration switcher must appear directly below PRO Benefits and above the offer ticket"
    );
    assert.ok(
      html.indexOf("pro-ticket-original-price") < html.indexOf("pro-ticket-selling-price"),
      "/pro ticket must render crossed-out MRP on the left side of the selling price"
    );
  });

  it("applies black-and-white gradient background and ScrollReveal across all policy pages", () => {
    for (const rel of [
      "components/legal/PrivacyPolicyContent.tsx",
      "app/terms-conditions/page.tsx",
      "app/cookie-policy/page.tsx",
      "app/support/page.tsx",
    ]) {
      const src = readSrc(rel);
      assert.ok(src.includes("ScrollReveal"), `${rel} must use ScrollReveal for section reveals`);
      assert.ok(
        src.includes("linear-gradient(180deg,#09090B") && src.includes("#FFFFFF_100%"),
        `${rel} must use monochrome black-and-white gradient background`
      );
      assert.ok(
        src.includes("skills-landing.css"),
        `${rel} must import skills-landing.css for ScrollReveal animation rules`
      );
    }
  });
});
