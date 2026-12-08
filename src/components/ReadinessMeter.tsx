"use client";

import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ReadinessScore } from "@/lib/schemas";

interface ReadinessMeterProps {
  score: ReadinessScore;
}

export function ReadinessMeter({ score }: ReadinessMeterProps) {
  const tierStyles =
    score.riskTier === "low"
      ? {
          pill: "border-confirmed-border bg-confirmed-bg text-confirmed-text",
          bar: "bg-confirmed-text",
          label: "Low Risk",
          icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        }
      : score.riskTier === "medium"
        ? {
            pill: "border-unclear-border bg-unclear-bg text-unclear-text",
            bar: "bg-unclear-text",
            label: "Medium Risk",
            icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          }
        : {
            pill: "border-missing-border bg-missing-bg text-missing-text",
            bar: "bg-missing-text",
            label: "High Risk",
            icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          };

  return (
    <section
      aria-label="Scope Readiness Score"
      className="rounded-xl border border-warm-border bg-cream/65 px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
              Scope Readiness
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-charcoal">
                {score.percentage}%
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tierStyles.pill}`}
              >
                {tierStyles.icon}
                <span>{tierStyles.label}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-confirmed-border bg-confirmed-bg px-2.5 py-1 font-medium text-confirmed-text">
            {score.confirmedCount} Confirmed
          </span>
          <span className="rounded-lg border border-unclear-border bg-unclear-bg px-2.5 py-1 font-medium text-unclear-text">
            {score.unclearCount} Unclear
          </span>
          <span className="rounded-lg border border-missing-border bg-missing-bg px-2.5 py-1 font-medium text-missing-text">
            {score.missingCount} Missing
          </span>
          {score.dismissedCount > 0 && (
            <span className="rounded-lg border border-warm-border bg-paper px-2.5 py-1 font-medium text-charcoal-muted">
              {score.dismissedCount} Dismissed
            </span>
          )}
        </div>
      </div>

      {/* Deterministic Progress Bar */}
      <div
        className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-sand"
        role="progressbar"
        aria-valuenow={score.percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Scope readiness ${score.percentage}%`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${tierStyles.bar}`}
          style={{ width: `${score.percentage}%` }}
        />
      </div>

      {score.highRiskGapCount > 0 && (
        <p className="mt-1.5 text-[11px] text-charcoal-muted">
          {score.highRiskGapCount} high-risk{" "}
          {score.highRiskGapCount === 1 ? "gap remains" : "gaps remain"} open
          — resolve via Grill Mode or client reply before kickoff.
        </p>
      )}
    </section>
  );
}
