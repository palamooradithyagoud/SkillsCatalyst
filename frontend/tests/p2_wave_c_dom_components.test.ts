import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import CareerCards from "@/components/career/CareerCards";
import TaskViewTabs from "@/components/tasks/TaskViewTabs";
import StageIndicator from "@/components/career/StageIndicator";
import ErrorBoundary from "@/components/ErrorBoundary";
import { CatalystButterflyIcon } from "@/components/ai-mentor/CatalystButterflyIcon";
import AnimatedFlameMascot from "@/components/auth/AnimatedFlameMascot";
import RoadmapSpotlightCard from "@/components/roadmaps/RoadmapSpotlightCard";
import { ROADMAP_CARDS } from "@/data/roadmaps/roadmapCards";

const MOCK_ROUTER = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: () => {},
  prefetch: async () => {},
};

describe("Wave C — P2-05 React Component DOM Rendering Tests", () => {
  it("renders CareerCards with keyboard-accessible roles, tabindex, and labels", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        AppRouterContext.Provider,
        { value: MOCK_ROUTER as unknown as React.ContextType<typeof AppRouterContext> },
        React.createElement(CareerCards, {
          onOpenPlacementPrep: () => {},
          onOpenResumeReview: () => {},
        })
      )
    );

    const roleCount = (html.match(/role="button"/g) || []).length;
    const tabCount = (html.match(/tabindex="0"/g) || []).length;
    assert.ok(roleCount >= 4, `Expected >=4 role="button" elements, got ${roleCount}`);
    assert.ok(tabCount >= 4, `Expected >=4 tabindex="0" elements, got ${tabCount}`);
    assert.ok(html.includes('aria-label="Open Quantitative Aptitude placement prep"'));
    assert.ok(html.includes('aria-label="Open Logical Reasoning placement prep"'));
    assert.ok(html.includes('aria-label="Open Verbal Ability placement prep"'));
    assert.ok(html.includes('aria-label="Open AI Resume Review"'));
  });

  it("renders TaskViewTabs with proper ARIA tablist/tab selection states and live counts", () => {
    const html = renderToStaticMarkup(
      React.createElement(TaskViewTabs, {
        activeView: "today",
        onSelectView: () => {},
        counts: {
          all: 14,
          today: 5,
          completed: 6,
          upcoming: 2,
          past_due: 1,
          in_progress: 3,
        },
      })
    );

    assert.ok(html.includes('role="tablist"'));
    assert.ok(html.includes('id="tab-today"'));
    assert.ok(html.includes('aria-selected="true"'));
    assert.ok(html.includes('aria-controls="tabpanel-today"'));
    assert.ok(html.includes('tabindex="0"'));
    assert.ok(html.includes(">14<") || html.includes("14"));
    assert.ok(html.includes(">5<") || html.includes("5"));
  });

  it("renders pure vector SVG emblems cleanly with zero fallback img tags", () => {
    const butterflyHtml = renderToStaticMarkup(
      React.createElement(CatalystButterflyIcon, { className: "size-6" })
    );
    const mascotHtml = renderToStaticMarkup(
      React.createElement(AnimatedFlameMascot, { size: 72 })
    );

    assert.ok(butterflyHtml.includes("<svg"));
    assert.ok(!butterflyHtml.includes("<img"));
    assert.ok(mascotHtml.includes("<svg"));
    assert.ok(!mascotHtml.includes("<img"));
  });

  it("renders RoadmapSpotlightCard with accent ink and optimized Next image attributes", () => {
    const sampleCard = ROADMAP_CARDS[0];
    assert.ok(sampleCard, "Expected at least one canonical roadmap card");

    const html = renderToStaticMarkup(
      React.createElement(RoadmapSpotlightCard, { card: sampleCard })
    );

    if (sampleCard.titleAccent) {
      assert.ok(html.includes(sampleCard.titleAccent));
    }
    assert.ok(html.includes(sampleCard.titlePrimary));
    assert.ok(html.includes(sampleCard.ctaLabel));
    assert.ok(html.includes(encodeURIComponent(sampleCard.imageSrc)) || html.includes(sampleCard.imageSrc));
  });

  it("renders StageIndicator active/completed states and ErrorBoundary child wrapper", () => {
    const doneHtml = renderToStaticMarkup(
      React.createElement(StageIndicator, { stage: 1, currentStage: 2, label: "Upload" })
    );
    const pendingHtml = renderToStaticMarkup(
      React.createElement(StageIndicator, { stage: 3, currentStage: 2, label: "Results" })
    );
    const boundaryHtml = renderToStaticMarkup(
      React.createElement(
        ErrorBoundary as unknown as React.ComponentType<
          React.PropsWithChildren<{ fallback?: React.ReactNode }>
        >,
        { fallback: React.createElement("div", null, "Custom Fallback") },
        React.createElement("main", null, "Healthy Content")
      )
    );

    assert.ok(doneHtml.includes("✓"));
    assert.ok(pendingHtml.includes(">3<"));
    assert.ok(boundaryHtml.includes("<main>Healthy Content</main>"));
    assert.ok(!boundaryHtml.includes("Custom Fallback"));
  });
});
