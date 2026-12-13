import { describe, expect, it } from "vitest";
import {
  buildDeterministicEstimates,
  calculateEstimateTotals,
  DEFAULT_ESTIMATE_CONFIG,
  formatCurrencyRange,
  formatHourRange,
} from "@/lib/core/estimator";
import type { AuditItem, ChecklistItem } from "@/lib/core/schemas";
import { formatProvenanceLabel } from "@/lib/utils/exporters";

function makeAuditItem(overrides: Partial<AuditItem>): AuditItem {
  return {
    id: "item-1",
    category: "deliverables",
    title: "4-Page Bakery Website",
    detail: "4 pages (Home, Menu, Order, Contact)",
    status: "confirmed",
    provenance: "client_quoted",
    riskLevel: "low",
    riskRationale: "Confirmed by client.",
    quoteSpan: {
      messageIndex: 0,
      quote: "4 pages (Home, Menu, Order, Contact)",
      start: 0,
      end: 36,
      verified: true,
    },
    clarifyingQuestion: null,
    quickOptions: [],
    freelancerNote: null,
    dismissed: false,
    ...overrides,
  };
}

describe("Scope-to-Estimate Deterministic Engine", () => {
  it("maps confirmed page counts and domain complexity into transparent freelancer_estimated rows", () => {
    const items: AuditItem[] = [
      makeAuditItem({
        id: "pages-1",
        category: "deliverables",
        title: "Core Pages",
        detail: "4 pages (Home, Menu, Order, Contact)",
      }),
      makeAuditItem({
        id: "stripe-1",
        category: "features",
        title: "Stripe Checkout",
        detail: "Stripe checkout for local pickup only",
      }),
      makeAuditItem({
        id: "launch-date",
        category: "timeline",
        title: "Launch Date",
        detail: "June 20",
      }),
    ];

    const summary = buildDeterministicEstimates(items, [], "web_dev", {
      hourlyRate: 60,
      currency: "USD",
      contingencyPercent: 10,
    });

    // Pure calendar dates are not billable build rows
    expect(summary.items).toHaveLength(2);
    expect(
      summary.items.every((row) => row.provenance === "freelancer_estimated")
    ).toBe(true);

    const pagesRow = summary.items.find((r) => r.sourceAuditItemId === "pages-1")!;
    expect(pagesRow.minHours).toBe(12); // 4 pages * 3 hrs
    expect(pagesRow.maxHours).toBe(20); // 4 pages * 5 hrs
    expect(pagesRow.rationale).toContain("4 pages");

    const stripeRow = summary.items.find(
      (r) => r.sourceAuditItemId === "stripe-1"
    )!;
    expect(stripeRow.minHours).toBe(10);
    expect(stripeRow.maxHours).toBe(16);

    // Subtotal 22-36 hrs + 10% contingency = 24.2-39.6 hrs * $60/hr
    expect(summary.subtotalMinHours).toBe(22);
    expect(summary.subtotalMaxHours).toBe(36);
    expect(summary.totalMinHours).toBe(24.2);
    expect(summary.totalMaxHours).toBe(39.6);
    expect(summary.totalMinCost).toBe(1452);
    expect(summary.totalMaxCost).toBe(2376);
  });

  it("strictly excludes unclear and missing 'To be confirmed' items from billable estimates", () => {
    const items: AuditItem[] = [
      makeAuditItem({
        id: "confirmed-copy",
        category: "deliverables",
        title: "Email Sequence",
        detail: "3 welcome emails",
      }),
      makeAuditItem({
        id: "open-unclear",
        category: "features",
        title: "Design polish",
        detail: "Make it modern and clean",
        status: "unclear",
        provenance: "to_be_confirmed",
        clarifyingQuestion: "Which references define modern?",
      }),
      makeAuditItem({
        id: "open-missing",
        category: "constraints",
        title: "Hosting Provider",
        detail: "To be confirmed",
        status: "missing",
        provenance: "to_be_confirmed",
        clarifyingQuestion: "Who owns hosting?",
      }),
      makeAuditItem({
        id: "dismissed-item",
        category: "features",
        title: "Ignored Legacy Portal",
        detail: "To be confirmed",
        status: "missing",
        provenance: "to_be_confirmed",
        dismissed: true,
      }),
    ];

    const summary = buildDeterministicEstimates(
      items,
      [],
      "content",
      DEFAULT_ESTIMATE_CONFIG
    );

    expect(summary.items).toHaveLength(1);
    expect(summary.items[0].minHours).toBe(6);
    expect(summary.items[0].maxHours).toBe(9);
    expect(summary.excludedOpenItems.map((i) => i.id)).toEqual([
      "open-unclear",
      "open-missing",
    ]);
    expect(formatProvenanceLabel("freelancer_estimated")).toBe(
      "Freelancer-Estimated"
    );
  });

  it("preserves freelancer customOverride edits and custom standalone rows across re-sync", () => {
    const items: AuditItem[] = [
      makeAuditItem({
        id: "figma-lib",
        category: "deliverables",
        title: "Figma Component Library",
        detail: "Figma component library for 1440px desktop",
      }),
    ];

    const customEdited = [
      {
        id: "est-figma-lib",
        sourceAuditItemId: "figma-lib",
        title: "Custom Edited Figma System",
        category: "deliverables" as const,
        rationale: "Adjusted after architecture review",
        minHours: 18,
        maxHours: 24,
        provenance: "freelancer_estimated" as const,
        customOverride: true,
      },
      {
        id: "est-custom-qa",
        sourceAuditItemId: null,
        title: "Handover Walkthrough",
        category: "definition_of_done" as const,
        rationale: "Custom milestone",
        minHours: 2,
        maxHours: 3,
        provenance: "freelancer_estimated" as const,
        customOverride: true,
      },
    ];

    const checklist: ChecklistItem[] = [];
    const summary = buildDeterministicEstimates(
      items,
      checklist,
      "ui_ux",
      { hourlyRate: 100, currency: "EUR", contingencyPercent: 0 },
      customEdited
    );

    expect(summary.items).toHaveLength(2);
    expect(summary.items[0].title).toBe("Custom Edited Figma System");
    expect(summary.items[0].minHours).toBe(18);
    expect(summary.totalMinCost).toBe(2000);
    expect(summary.totalMaxCost).toBe(2700);
    expect(formatCurrencyRange(2000, 2700, "EUR")).toBe("€2,000–€2,700");
    expect(formatHourRange(20, 27)).toBe("20–27 hrs");
  });

  it("calculates totals cleanly for zero-contingency and zero-hour edge cases", () => {
    const totals = calculateEstimateTotals([], {
      hourlyRate: 75,
      currency: "GBP",
      contingencyPercent: 20,
    });
    expect(totals.totalMinHours).toBe(0);
    expect(totals.totalMaxHours).toBe(0);
    expect(totals.totalMinCost).toBe(0);
    expect(totals.totalMaxCost).toBe(0);
  });
});
