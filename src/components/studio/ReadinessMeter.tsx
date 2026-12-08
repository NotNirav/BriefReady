"use client";

import {
  AlertTriangle,
  ArrowRight,
  Flame,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { WorkspaceTab } from "@/hooks/useBriefState";
import type {
  ChecklistItem,
  ReadinessScore,
  RequirementStatus,
} from "@/lib/core/schemas";

export type AuditStageFilter = "all" | RequirementStatus | "dismissed";

interface ReadinessMeterProps {
  score: ReadinessScore;
  checklist?: ChecklistItem[];
  openQuestionsCount?: number;
  activeFilter?: AuditStageFilter;
  onSelectStage?: (filter: AuditStageFilter) => void;
  onJumpTab?: (tab: WorkspaceTab) => void;
  onOpenGrillMode?: () => void;
}

export function ReadinessMeter({
  score,
  checklist = [],
  openQuestionsCount = 0,
  activeFilter = "all",
  onSelectStage,
  onJumpTab,
  onOpenGrillMode,
}: ReadinessMeterProps) {
  const gapCount = score.unclearCount + score.missingCount;
  const maxStage = Math.max(score.totalActiveCount, 1);

  const readyChecklistCount = checklist.filter((c) => !c.blocked).length;
  const totalChecklistCount = checklist.length;
  const checklistReadyPercent =
    totalChecklistCount > 0
      ? Math.round((readyChecklistCount / totalChecklistCount) * 100)
      : 100;

  const confirmedPercent =
    score.totalActiveCount > 0
      ? Math.round((score.confirmedCount / score.totalActiveCount) * 100)
      : 0;

  const resolvedGapBase = Math.max(score.totalActiveCount, 1);
  const resolvedPercent = Math.round(
    ((score.totalActiveCount - gapCount) / resolvedGapBase) * 100
  );

  const tierStyles =
    score.riskTier === "low"
      ? {
          pill: "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-text)]",
          label: "Low risk",
          icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        }
      : score.riskTier === "medium"
        ? {
            pill: "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-text)]",
            label: "Medium risk",
            icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          }
        : {
            pill: "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-text)]",
            label: "High risk",
            icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          };

  const stages: Array<{
    key: AuditStageFilter;
    label: string;
    count: number;
    stripeClass: string;
    activeBarClass: string;
    barHeight: number;
  }> = [
    {
      key: "all",
      label: "Active scope",
      count: score.totalActiveCount,
      stripeClass: "stripe-blue",
      activeBarClass: "bg-gradient-to-b from-[#2563eb] to-[#1d4ed8]",
      barHeight: 94,
    },
    {
      key: "confirmed",
      label: "Confirmed",
      count: score.confirmedCount,
      stripeClass: "stripe-green",
      activeBarClass: "bg-gradient-to-b from-[#16a34a] to-[#047857]",
      barHeight: Math.max(
        18,
        Math.round((score.confirmedCount / maxStage) * 94)
      ),
    },
    {
      key: "unclear",
      label: "Unclear traps",
      count: score.unclearCount,
      stripeClass: "stripe-amber",
      activeBarClass: "bg-gradient-to-b from-[#f59e0b] to-[#d97706]",
      barHeight: Math.max(
        18,
        Math.round((score.unclearCount / maxStage) * 94)
      ),
    },
    {
      key: "missing",
      label: "Missing specs",
      count: score.missingCount,
      stripeClass: "stripe-pink",
      activeBarClass: "bg-gradient-to-b from-[#ec4899] to-[#db2777]",
      barHeight: Math.max(
        18,
        Math.round((score.missingCount / maxStage) * 94)
      ),
    },
  ];

  const activeStageSummary =
    activeFilter === "confirmed"
      ? `${score.confirmedCount} of ${score.totalActiveCount} requirements verified against verbatim quotes or clarifications`
      : activeFilter === "unclear"
        ? `${score.unclearCount} vague words or ambiguous expectations flagged for client clarification`
        : activeFilter === "missing"
          ? `${score.missingCount} critical domain specifications missing and held as To be confirmed`
          : `${confirmedPercent}% of active requirements are confirmed (${score.highRiskGapCount} high-risk ${score.highRiskGapCount === 1 ? "gap" : "gaps"} remaining)`;

  return (
    <section
      aria-label="Scope verification analytics"
      className="grid gap-5 xl:grid-cols-12"
    >
      {/* Left 8-col Bento Card: Interactive Verification Pipeline */}
      <div className="xl:col-span-8 flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-white p-5 sm:p-6 shadow-[var(--shadow-xs)]">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[19px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                Requirement verification pipeline
              </h2>
              <p className="mt-0.5 text-[14px] text-[var(--ink-muted)]">
                Select any stage below to filter the audit list by verification
                state.
              </p>
            </div>

            {score.dismissedCount > 0 && onSelectStage && (
              <button
                type="button"
                onClick={() => onSelectStage("dismissed")}
                className={`rounded-full border px-3 py-1 text-[13px] font-medium tabular-nums transition-[background-color,border-color,color] duration-150 ${
                  activeFilter === "dismissed"
                    ? "border-[var(--bg-obsidian)] bg-[var(--bg-obsidian)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {score.dismissedCount} dismissed
              </button>
            )}
          </div>

          <p className="mt-3 text-[13px] font-medium text-[var(--ink-secondary)]">
            {activeStageSummary}
          </p>

          {/* 4 Interactive Diagonal-Striped Columns (OrbitBridge Signature Visual) */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stages.map((stage) => {
              const selected = activeFilter === stage.key;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => onSelectStage?.(stage.key)}
                  aria-pressed={selected}
                  className={`group flex flex-col justify-between rounded-[20px] p-3.5 text-left transition-[background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
                    selected
                      ? "border border-[#bfdbfe] bg-gradient-to-b from-[#f8fbff] to-[#eef4ff]/60 shadow-[var(--shadow-sm)]"
                      : "border border-transparent bg-transparent hover:bg-[var(--bg-canvas)]/70"
                  }`}
                >
                  <div>
                    <div className="text-[13px] font-medium text-[var(--ink-muted)]">
                      {stage.label}
                    </div>
                    <div className="mt-0.5 font-display text-[26px] font-bold tracking-[-0.03em] text-[var(--ink-primary)] tabular-nums">
                      {stage.count}
                    </div>
                  </div>

                  <div className="mt-4 flex h-[108px] w-full items-end">
                    <div
                      className={`w-full rounded-[16px] transition-[height,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.01] ${
                        selected ? stage.activeBarClass : stage.stripeClass
                      }`}
                      style={{
                        height: `${stage.count === 0 ? 12 : stage.barHeight}%`,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Bottom Quick-Jump Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 px-4 py-2.5 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[var(--ink-muted)]">
              Quick jump:
            </span>
            {(
              [
                { tab: "audit", label: "Audit list" },
                { tab: "brief", label: "Draft brief" },
                { tab: "checklist", label: "Checklist" },
                { tab: "questions", label: "Client questions" },
              ] as Array<{ tab: WorkspaceTab; label: string }>
            ).map((item) => (
              <button
                key={item.tab}
                type="button"
                onClick={() => onJumpTab?.(item.tab)}
                className="rounded-full bg-white px-2.5 py-1 text-[13px] font-medium text-[var(--ink-secondary)] border border-[var(--border-subtle)] transition-[border-color,color] duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                {item.label}
              </button>
            ))}
          </div>

          {gapCount > 0 && onOpenGrillMode && (
            <button
              type="button"
              onClick={onOpenGrillMode}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-primary)] transition-colors duration-150 hover:text-[var(--accent-primary-hover)]"
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Triage {gapCount} gaps</span>
            </button>
          )}
        </div>
      </div>

      {/* Right 4-col Bento Card: Scope Readiness Score & Striped Meters */}
      <div className="xl:col-span-4 flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-white p-5 sm:p-6 shadow-[var(--shadow-xs)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
              Scope readiness
            </h2>
            {gapCount > 0 && onOpenGrillMode && (
              <button
                type="button"
                onClick={onOpenGrillMode}
                className="text-[13px] font-semibold text-[var(--accent-primary)] transition-colors duration-150 hover:text-[var(--accent-primary-hover)]"
              >
                Run Grill Mode
              </button>
            )}
          </div>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="font-display text-[44px] font-bold leading-none tracking-[-0.04em] text-[var(--ink-primary)] tabular-nums">
              {score.percentage}%
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${tierStyles.pill}`}
            >
              {tierStyles.icon}
              <span>{tierStyles.label}</span>
            </span>
          </div>

          <p className="mt-1.5 text-[14px] text-[var(--ink-muted)]">
            Deterministic score weighted by confirmed quotes and open delivery
            risk.
          </p>

          {/* 3 Diagonal-Striped Horizontal Progress Bars */}
          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[var(--ink-secondary)]">
                  Confirmed requirements
                </span>
                <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                  {score.confirmedCount}/{score.totalActiveCount}
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                role="progressbar"
                aria-valuenow={score.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Scope readiness ${score.percentage}%`}
              >
                <div
                  className="stripe-green h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${confirmedPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[var(--ink-secondary)]">
                  Deliverables unblocked
                </span>
                <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                  {readyChecklistCount}/{totalChecklistCount}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="stripe-blue h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${checklistReadyPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[var(--ink-secondary)]">
                  Ambiguities cleared
                </span>
                <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                  {resolvedPercent}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="stripe-pink h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${resolvedPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 text-[13px]">
          <span className="text-[var(--ink-muted)] tabular-nums">
            {score.highRiskGapCount > 0
              ? `${score.highRiskGapCount} high-risk ${score.highRiskGapCount === 1 ? "blocker" : "blockers"} open`
              : "All high-risk blockers resolved"}
          </span>

          {onJumpTab && (
            <button
              type="button"
              onClick={() => onJumpTab("questions")}
              className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--accent-primary)] tabular-nums"
            >
              <span>
                {openQuestionsCount}{" "}
                {openQuestionsCount === 1 ? "question" : "questions"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
