import { describe, expect, it } from "vitest";
import { calculateReadiness } from "@/lib/core/readiness";
import type { AuditItem } from "@/lib/core/schemas";

function item(
  id: string,
  status: AuditItem["status"],
  riskLevel: AuditItem["riskLevel"] = "medium",
  dismissed = false
): AuditItem {
  return {
    id,
    category: "features",
    title: `Item ${id}`,
    detail: status === "missing" ? "To be confirmed" : `Detail ${id}`,
    status,
    provenance: status === "confirmed" ? "client_quoted" : "to_be_confirmed",
    riskLevel,
    riskRationale: "Test rationale.",
    quoteSpan: null,
    clarifyingQuestion: status === "confirmed" ? null : "Clarify?",
    quickOptions: [],
    freelancerNote: null,
    dismissed,
  };
}

describe("Readiness Engine (src/lib/readiness.ts)", () => {
  it("returns 0% high risk when there are zero audit items", () => {
    const score = calculateReadiness([]);
    expect(score).toEqual({
      confirmedCount: 0,
      unclearCount: 0,
      missingCount: 0,
      dismissedCount: 0,
      totalActiveCount: 0,
      highRiskGapCount: 0,
      percentage: 0,
      riskTier: "high",
    });
  });

  it("returns 100% low risk when all existing items are dismissed", () => {
    const score = calculateReadiness([
      item("1", "missing", "high", true),
      item("2", "unclear", "medium", true),
    ]);
    expect(score.percentage).toBe(100);
    expect(score.riskTier).toBe("low");
    expect(score.dismissedCount).toBe(2);
    expect(score.totalActiveCount).toBe(0);
  });

  it("computes weighted score (confirmed=1.0, unclear=0.25, missing=0) and risk tiers accurately", () => {
    // 1 confirmed + 1 unclear + 2 missing => (1 + 0.25) / 4 = 31.25 => 31% => high (<45%)
    const lowPct = calculateReadiness([
      item("1", "confirmed", "low"),
      item("2", "unclear", "low"),
      item("3", "missing", "low"),
      item("4", "missing", "low"),
    ]);
    expect(lowPct.percentage).toBe(31);
    expect(lowPct.highRiskGapCount).toBe(0);
    expect(lowPct.riskTier).toBe("high");

    // 2 confirmed + 2 unclear => (2 + 0.5) / 4 = 62.5 => 63% => medium (45-74%, <3 high gaps)
    const midPct = calculateReadiness([
      item("1", "confirmed", "low"),
      item("2", "confirmed", "low"),
      item("3", "unclear", "high"),
      item("4", "unclear", "high"),
    ]);
    expect(midPct.percentage).toBe(63);
    expect(midPct.highRiskGapCount).toBe(2);
    expect(midPct.riskTier).toBe("medium");

    // >= 75% with 1 high-risk gap => still medium (cannot be low until highRiskGapCount === 0)
    const blockedFromLow = calculateReadiness([
      item("1", "confirmed", "low"),
      item("2", "confirmed", "low"),
      item("3", "confirmed", "low"),
      item("4", "missing", "high"),
    ]);
    expect(blockedFromLow.percentage).toBe(75);
    expect(blockedFromLow.highRiskGapCount).toBe(1);
    expect(blockedFromLow.riskTier).toBe("medium");

    // >= 75% with 0 high-risk gaps => low
    const readyLowRisk = calculateReadiness([
      item("1", "confirmed", "low"),
      item("2", "confirmed", "low"),
      item("3", "confirmed", "low"),
      item("4", "unclear", "medium"),
    ]);
    expect(readyLowRisk.percentage).toBe(81);
    expect(readyLowRisk.highRiskGapCount).toBe(0);
    expect(readyLowRisk.riskTier).toBe("low");
  });

  it("enforces high risk override when >= 3 high-risk gaps exist even if percentage >= 75%", () => {
    // 10 confirmed + 1 unclear (0.25) + 2 missing (0) => 10.25/13 = 79%, but 3 high-risk gaps => high
    const items = [
      ...Array.from({ length: 10 }, (_, i) => item(`c-${i}`, "confirmed", "low")),
      item("h-1", "missing", "high"),
      item("h-2", "unclear", "high"),
      item("h-3", "missing", "high"),
    ];

    const score = calculateReadiness(items);
    expect(score.percentage).toBe(79);
    expect(score.highRiskGapCount).toBe(3);
    expect(score.riskTier).toBe("high");
  });

  it("improves readiness live across Grill Mode clarification and dismissal transitions", () => {
    const initial: AuditItem[] = [
      item("1", "confirmed", "low"),
      item("2", "missing", "high"),
      item("3", "unclear", "high"),
      item("4", "missing", "high"),
    ];
    const startScore = calculateReadiness(initial);
    expect(startScore.percentage).toBe(31);
    expect(startScore.riskTier).toBe("high");

    // Clarify 2 high-risk gaps + dismiss 1 irrelevant gap
    const afterGrill: AuditItem[] = [
      initial[0],
      { ...initial[1], status: "confirmed", provenance: "freelancer_clarified" },
      { ...initial[2], status: "confirmed", provenance: "freelancer_clarified" },
      { ...initial[3], dismissed: true },
    ];
    const endScore = calculateReadiness(afterGrill);
    expect(endScore.percentage).toBe(100);
    expect(endScore.dismissedCount).toBe(1);
    expect(endScore.highRiskGapCount).toBe(0);
    expect(endScore.riskTier).toBe("low");
  });
});
