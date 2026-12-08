import type { AuditItem, ReadinessScore, RiskLevel } from "./schemas";

/**
 * Deterministically computes Scope-Readiness % and Risk Tier from active
 * (non-dismissed) audit items.
 *
 * Weights: confirmed = 1.0, unclear = 0.25, missing = 0.
 * Risk tiers:
 * - "high": percentage < 45 OR highRiskGapCount >= 3 (or 0 total items)
 * - "low": percentage >= 75 AND highRiskGapCount === 0
 * - "medium": otherwise (45%–74%, or >= 75% with 1–2 high-risk gaps)
 */
export function calculateReadiness(auditItems: AuditItem[]): ReadinessScore {
  const activeItems = auditItems.filter((item) => !item.dismissed);
  const dismissedCount = auditItems.length - activeItems.length;

  const confirmedCount = activeItems.filter(
    (item) => item.status === "confirmed"
  ).length;
  const unclearCount = activeItems.filter(
    (item) => item.status === "unclear"
  ).length;
  const missingCount = activeItems.filter(
    (item) => item.status === "missing"
  ).length;

  const highRiskGapCount = activeItems.filter(
    (item) =>
      (item.status === "unclear" || item.status === "missing") &&
      item.riskLevel === "high"
  ).length;

  const totalActiveCount = activeItems.length;

  let percentage: number;
  if (auditItems.length === 0) {
    percentage = 0;
  } else if (totalActiveCount === 0) {
    percentage = 100;
  } else {
    const weightedScore = confirmedCount * 1.0 + unclearCount * 0.25;
    percentage = Math.round((weightedScore / totalActiveCount) * 100);
  }

  let riskTier: RiskLevel;
  if (auditItems.length === 0 || percentage < 45 || highRiskGapCount >= 3) {
    riskTier = "high";
  } else if (percentage >= 75 && highRiskGapCount === 0) {
    riskTier = "low";
  } else {
    riskTier = "medium";
  }

  return {
    confirmedCount,
    unclearCount,
    missingCount,
    dismissedCount,
    totalActiveCount,
    highRiskGapCount,
    percentage,
    riskTier,
  };
}
