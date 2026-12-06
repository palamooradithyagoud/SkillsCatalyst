import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.resolve(__dirname, "..", relPath), "utf8");
}

describe("Explore Scholarships Horizontal Card Layout & Events-Matched Theme Suite", () => {
  it("removes all purple/indigo styling and renders horizontal split cards matching EventsWidget", () => {
    const widgetSrc = readFrontend("components/explore/ScholarshipsWidget.tsx");
    const detailSrc = readFrontend("components/explore/ScholarshipDetailView.tsx");
    const detailPageSrc = readFrontend("app/scholarships/[id]/page.tsx");

    for (const [name, src] of [
      ["ScholarshipsWidget.tsx", widgetSrc],
      ["ScholarshipDetailView.tsx", detailSrc],
      ["app/scholarships/[id]/page.tsx", detailPageSrc],
    ] as const) {
      assert.ok(!/purple|indigo|violet|#C084FC|#EDE9FE/i.test(src), `${name} must not contain any purple/indigo theme colors`);
    }

    // Horizontal split card structure matching EventsWidget, displaying only scholarship name & last date
    assert.ok(widgetSrc.includes("md:grid-cols-2"), "Must render compact 2-column grid on tablet/desktop");
    assert.ok(widgetSrc.includes("flex-row"), "Must use compact horizontal split card layout");
    assert.ok(widgetSrc.includes("rounded-none"), "Scholarship poster container must stay rectangular without rounded corners");
    assert.ok(widgetSrc.includes("object-contain"), "Scholarship poster image must fit cleanly without cropping banner edges");
    assert.ok(widgetSrc.includes("bg-[#D5FF38]"), "Must preserve brand acid lime styling");
    assert.ok(widgetSrc.includes("{item.name}"), "Scholarship card must render scholarship name");
    assert.ok(widgetSrc.includes("Last date:"), "Scholarship card must render last date to apply");
    assert.ok(!widgetSrc.includes("{item.eligibility}"), "Scholarship card must omit eligibility snippet");
    assert.ok(!widgetSrc.includes("{item.provided_by}"), "Scholarship card must omit provider line");
    assert.ok(!widgetSrc.includes("{item.qualification_required}"), "Scholarship card must omit qualification pill");
    assert.ok(!widgetSrc.includes("Applications Closing"), "Scholarship card must omit status clutter");
    assert.ok(widgetSrc.includes("bg-[#14171D]") || widgetSrc.includes('backgroundColor: "#14171D"'), "Mobile hero must use dark charcoal base matching Events");

    // Preserve accessibility & count contracts
    assert.ok(widgetSrc.includes('id="scholarships-search-input"'), "Must preserve desktop search input id");
    assert.ok(widgetSrc.includes('aria-label="Search scholarships by name, provider, or qualification"'), "Must preserve descriptive aria-label");
    assert.ok(widgetSrc.includes("Available Scholarship"), "Must preserve Available Scholarship count copy");
    assert.ok(widgetSrc.includes("setSelectedScholarship"), "Must open scholarship details in-place modal like Events");

    // Detail modal & view matching EventsWidget Total Info Modal
    assert.ok(detailSrc.includes("getUtcDeadlineBadge"), "Must render stacked calendar deadline badge");
    assert.ok(detailSrc.includes('aria-label="Back to scholarships"'), "Must provide accessible back button for desktop and mobile");
    assert.ok(detailSrc.includes('aria-label="Open scholarship portal"'), "Must include external portal link button");
    assert.ok(detailSrc.includes('aria-label="Share scholarship"'), "Must include share button");
    assert.ok(detailSrc.includes("bg-[#D5FF38]"), "Detail view must use Acid Lime badge & primary CTA");
  });
});
