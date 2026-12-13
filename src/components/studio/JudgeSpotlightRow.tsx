"use client";

import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useMemo } from "react";
import type { HighlightedSpan, WorkspaceTab } from "@/hooks/useBriefState";
import { SAMPLE_PRESETS, STRESS_DEMO_PRESET } from "@/lib/data/samplePresets";
import type {
  AuditItem,
  BriefState,
  QuoteSpan,
  RequirementCategory,
  RequirementStatus,
} from "@/lib/core/schemas";

const COVERAGE_COLUMNS: Array<{
  category: RequirementCategory;
  shortLabel: string;
}> = [
  { category: "deliverables", shortLabel: "Deliv" },
  { category: "features", shortLabel: "Feat" },
  { category: "constraints", shortLabel: "Limit" },
  { category: "timeline", shortLabel: "Time" },
  { category: "responsibilities", shortLabel: "Owner" },
  { category: "definition_of_done", shortLabel: "Done" },
];

interface JudgeSpotlightRowProps {
  state: BriefState;
  highlightedSpan: HighlightedSpan | null;
  isReconciling: boolean;
  onHighlightQuote: (
    span: QuoteSpan | null,
    itemId?: string,
    status?: RequirementStatus
  ) => void;
  onOpenGrillMode: () => void;
  onSimulateReply: (replyText: string) => void;
  onJumpTab: (tab: WorkspaceTab) => void;
}

export function JudgeSpotlightRow({
  state,
  highlightedSpan,
  isReconciling,
  onHighlightQuote,
  onOpenGrillMode,
  onSimulateReply,
  onJumpTab,
}: JudgeSpotlightRowProps) {
  const unclearTraps = useMemo(() => {
    return state.auditItems.filter(
      (item) =>
        !item.dismissed && item.status === "unclear" && Boolean(item.quoteSpan)
    );
  }, [state.auditItems]);

  const gapCount =
    state.readinessScore.unclearCount + state.readinessScore.missingCount;

  const matchingSampleReply = useMemo(() => {
    const initialRaw = state.messages[0]?.rawText.trim() ?? "";
    const exact = [...SAMPLE_PRESETS, STRESS_DEMO_PRESET].find(
      (p) => p.rawText.trim() === initialRaw
    );
    return exact?.sampleFollowUpReply ?? null;
  }, [state.messages]);

  const coverageByCategory = useMemo(() => {
    return COVERAGE_COLUMNS.map((col) => {
      const items = state.auditItems.filter(
        (item) => !item.dismissed && item.category === col.category
      );
      return {
        ...col,
        items,
      };
    });
  }, [state.auditItems]);

  const canSimulateFirstReply =
    Boolean(matchingSampleReply) && state.messages.length === 1 && gapCount > 0;

  return (
    <section
      aria-label="Live demo highlights"
      className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
    >
      {/* Card 1: Sunlit Chromatic Vague Traps Spotlight */}
      <div
        className={`flex flex-col justify-between rounded-[24px] border p-5 sm:p-6 shadow-[var(--shadow-xs)] ${
          unclearTraps.length > 0
            ? "border-[#f5e699] bg-[#fefce8]"
            : "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)]"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              {unclearTraps.length > 0
                ? "Vague traps spotlight"
                : "Zero vague traps open"}
            </h2>
            <span className="font-display text-[22px] font-bold text-[var(--ink-primary)] tabular-nums">
              {unclearTraps.length}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
            {unclearTraps.length > 0
              ? "Click any caught trap below to spotlight its exact phrase in the locked message."
              : "Every subjective phrase in this thread has been clarified or resolved."}
          </p>

          {unclearTraps.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {unclearTraps.slice(0, 7).map((item: AuditItem) => {
                const active = highlightedSpan?.itemId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.quoteSpan) {
                        onHighlightQuote(item.quoteSpan, item.id, item.status);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] ${
                      active
                        ? "border-[#14151a] bg-[#14151a] text-[#ffe81a]"
                        : "border-[#eab308]/50 bg-white text-[#854d0e] hover:border-[#ca8a04] hover:bg-[#fef08a]/60"
                    }`}
                  >
                    <AlertTriangle
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span>&ldquo;{item.quoteSpan?.quote}&rdquo;</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-2 text-[14px] font-semibold text-[var(--status-confirmed-text)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>All ambiguous wording verified</span>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-black/10 pt-3.5 text-[13px]">
          <span className="font-medium text-[var(--ink-secondary)]">
            Deterministic lexicon check
          </span>
          {unclearTraps.length > 0 && (
            <button
              type="button"
              onClick={onOpenGrillMode}
              className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-primary)]"
            >
              <span>Grill traps</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Card 2: OrbitBridge-Inspired Dot-Matrix Brief Coverage Visual */}
      <div className="flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-white p-5 sm:p-6 shadow-[var(--shadow-xs)]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              Brief coverage matrix
            </h2>
            <span className="text-[13px] font-medium text-[var(--ink-muted)] tabular-nums">
              6 brief sections
            </span>
          </div>

          {/* 6-Column Dot Matrix */}
          <div className="mt-5 grid grid-cols-6 gap-2 items-end min-h-[86px]">
            {coverageByCategory.map((col) => {
              const dots =
                col.items.length > 0
                  ? col.items.slice(0, 5)
                  : [{ id: `empty-${col.category}`, status: "empty" as const }];
              return (
                <div
                  key={col.category}
                  className="flex flex-col items-center gap-2"
                >
                  <div className="flex flex-col-reverse items-center gap-1.5 min-h-[58px] justify-start">
                    {dots.map((dot) => {
                      const dotClass =
                        dot.status === "confirmed"
                          ? "bg-[#16a34a]"
                          : dot.status === "unclear"
                            ? "bg-[#f59e0b]"
                            : dot.status === "missing"
                              ? "bg-[#ec4899]"
                              : "bg-[var(--bg-muted)]";
                      return (
                        <span
                          key={dot.id}
                          title={`${col.shortLabel}: ${dot.status}`}
                          className={`h-2.5 w-2.5 rounded-full ${dotClass}`}
                        />
                      );
                    })}
                  </div>
                  <span className="text-[12px] font-medium text-[var(--ink-muted)]">
                    {col.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5 text-[12px]">
          <div className="flex items-center gap-3 text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#16a34a]" />
              Confirmed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
              Unclear
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#ec4899]" />
              Missing
            </span>
          </div>

          <button
            type="button"
            onClick={() => onJumpTab("brief")}
            className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-primary)]"
          >
            <span>Open brief</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Card 3: OrbitBridge Signature Luminous Gradient Action Card */}
      <div className="md:col-span-2 xl:col-span-1 flex flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#fb923c] p-5 sm:p-6 text-white shadow-[var(--shadow-sm)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-[12px] font-semibold backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#ffe81a]" aria-hidden="true" />
              <span>
                {canSimulateFirstReply
                  ? "Live demo spotlight"
                  : gapCount > 0
                    ? "Next move"
                    : "Ready to export"}
              </span>
            </span>

            <button
              type="button"
              onClick={
                canSimulateFirstReply && matchingSampleReply
                  ? () => onSimulateReply(matchingSampleReply)
                  : gapCount > 0
                    ? onOpenGrillMode
                    : () => onJumpTab("brief")
              }
              disabled={isReconciling}
              aria-label="Run recommended next action"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white transition-[background-color,transform] duration-150 hover:bg-white/30 active:scale-95 disabled:opacity-50"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h2 className="mt-4 font-display text-[22px] font-bold leading-tight tracking-[-0.025em]">
            {canSimulateFirstReply
              ? "Simulate client follow-up reply"
              : gapCount > 0
                ? `Clear ${gapCount} remaining ${gapCount === 1 ? "gap" : "gaps"} in Grill Mode`
                : "Scope verified and ready to ship"}
          </h2>

          <p className="mt-2 text-[14px] leading-relaxed text-white/90">
            {canSimulateFirstReply
              ? "Trigger a realistic client reply in one click to watch blockers resolve, quotes verify, and readiness jump live."
              : gapCount > 0
                ? "Step through open delivery risks ranked high to low and unlock blocked deliverables immediately."
                : "Every active requirement is verified with clear provenance. Copy Markdown or print the client brief."}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {canSimulateFirstReply && matchingSampleReply ? (
            <>
              <button
                type="button"
                disabled={isReconciling}
                onClick={() => onSimulateReply(matchingSampleReply)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#14151a] shadow-xs transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
              >
                {isReconciling ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Reconciling reply...</span>
                  </>
                ) : (
                  <>
                    <span>Reconcile sample reply</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenGrillMode}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/25"
              >
                <Flame className="h-3.5 w-3.5 text-[#ffe81a]" aria-hidden="true" />
                <span>Grill Mode</span>
              </button>
            </>
          ) : gapCount > 0 ? (
            <>
              <button
                type="button"
                onClick={onOpenGrillMode}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#14151a] shadow-xs transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.98]"
              >
                <Flame className="h-3.5 w-3.5 text-[#f59e0b]" aria-hidden="true" />
                <span>Launch Grill Mode</span>
              </button>
              <button
                type="button"
                onClick={() => onJumpTab("questions")}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/25"
              >
                <span>Draft client questions</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onJumpTab("brief")}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#14151a] shadow-xs transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.98]"
            >
              <span>Review Draft Brief</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
