"use client";

import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Quote,
  RotateCcw,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { HighlightedSpan } from "@/hooks/useBriefState";
import type {
  AuditItem,
  QuoteSpan,
  RequirementStatus,
  RiskLevel,
} from "@/lib/core/schemas";
import type { AuditStageFilter } from "./ReadinessMeter";
import { MediaSourceViewer } from "./MediaSourceViewer";
import {
  CATEGORY_LABELS,
  ProvenanceBadge,
  RiskBadge,
  StatusBadge,
} from "@/components/ui/StatusBadges";

const STATUS_ORDER: Record<RequirementStatus, number> = {
  unclear: 0,
  missing: 1,
  confirmed: 2,
};

const RISK_ORDER: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

interface AuditListProps {
  auditItems: AuditItem[];
  highlightedSpan: HighlightedSpan | null;
  filter?: AuditStageFilter;
  onFilterChange?: (filter: AuditStageFilter) => void;
  onHighlightQuote: (
    span: QuoteSpan | null,
    itemId?: string,
    status?: RequirementStatus
  ) => void;
  onUpdateItem: (
    itemId: string,
    patch: Partial<
      Pick<
        AuditItem,
        | "title"
        | "detail"
        | "status"
        | "provenance"
        | "riskLevel"
        | "clarifyingQuestion"
        | "freelancerNote"
      >
    >
  ) => void;
  onDismissItem: (itemId: string, dismissed?: boolean) => void;
  onOpenGrillMode: () => void;
}

export function AuditList({
  auditItems,
  highlightedSpan,
  filter: controlledFilter,
  onFilterChange,
  onHighlightQuote,
  onUpdateItem,
  onDismissItem,
  onOpenGrillMode,
}: AuditListProps) {
  const [internalFilter, setInternalFilter] = useState<AuditStageFilter>("all");
  const filter = controlledFilter ?? internalFilter;
  const setFilter = (next: AuditStageFilter) => {
    setInternalFilter(next);
    onFilterChange?.(next);
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftDetail, setDraftDetail] = useState("");
  const [draftQuestion, setDraftQuestion] = useState("");
  const [draftStatus, setDraftStatus] = useState<RequirementStatus>("unclear");
  const [draftRisk, setDraftRisk] = useState<RiskLevel>("medium");

  const counts = useMemo(() => {
    const active = auditItems.filter((i) => !i.dismissed);
    return {
      all: active.length,
      confirmed: active.filter((i) => i.status === "confirmed").length,
      unclear: active.filter((i) => i.status === "unclear").length,
      missing: active.filter((i) => i.status === "missing").length,
      dismissed: auditItems.filter((i) => i.dismissed).length,
    };
  }, [auditItems]);

  const gapCount = counts.unclear + counts.missing;

  const visibleItems = useMemo(() => {
    const filtered = auditItems.filter((item) => {
      if (filter === "dismissed") return item.dismissed;
      if (item.dismissed) return false;
      if (filter === "all") return true;
      return item.status === filter;
    });

    return [...filtered].sort((a, b) => {
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      return RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel];
    });
  }, [auditItems, filter]);

  const startEditing = (item: AuditItem) => {
    setEditingId(item.id);
    setDraftDetail(item.detail);
    setDraftQuestion(item.clarifyingQuestion ?? "");
    setDraftStatus(item.status);
    setDraftRisk(item.riskLevel);
  };

  const saveEditing = (item: AuditItem) => {
    const cleanDetail = draftDetail.trim() || item.detail;
    const isNowConfirmed = draftStatus === "confirmed";
    const nextProvenance =
      isNowConfirmed && item.provenance !== "client_quoted"
        ? "freelancer_clarified"
        : !isNowConfirmed && item.provenance === "freelancer_clarified"
          ? "to_be_confirmed"
          : item.provenance;

    onUpdateItem(item.id, {
      detail: cleanDetail,
      status: draftStatus,
      provenance: nextProvenance,
      riskLevel: draftRisk,
      clarifyingQuestion: isNowConfirmed
        ? null
        : draftQuestion.trim() || item.clarifyingQuestion,
      freelancerNote:
        nextProvenance === "freelancer_clarified"
          ? cleanDetail
          : item.freelancerNote,
    });
    setEditingId(null);
  };

  const filterButtons: Array<{
    key: AuditStageFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All active", count: counts.all },
    { key: "unclear", label: "Unclear", count: counts.unclear },
    { key: "missing", label: "Missing", count: counts.missing },
    { key: "confirmed", label: "Confirmed", count: counts.confirmed },
    ...(counts.dismissed > 0
      ? [{ key: "dismissed" as const, label: "Dismissed", count: counts.dismissed }]
      : []),
  ];

  return (
    <section aria-label="Requirement Audit List" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            Fact-verified requirement audit
          </h2>
          <p className="mt-0.5 text-[14px] text-[var(--ink-muted)]">
            Hover or click any quoted item to highlight its verbatim span in the
            locked source thread.
          </p>
        </div>

        {/* Connected Segmented Filter Control */}
        <div
          className="inline-flex flex-wrap items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
          role="radiogroup"
          aria-label="Filter audit items"
        >
          {filterButtons.map((btn) => {
            const active = filter === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFilter(btn.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-[background-color,color] duration-150 ${
                  active
                    ? "bg-[var(--bg-obsidian)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <span>{btn.label}</span>
                <span className="tabular-nums opacity-75">{btn.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/50 p-8 text-center">
          <p className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
            No requirements match this filter.
          </p>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            Switch filters above or paste a client reply to resolve open gaps.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)]">
          {visibleItems.map((item) => {
            const isHighlighted = highlightedSpan?.itemId === item.id;
            const isEditing = editingId === item.id;
            const hasVerifiedQuote = Boolean(item.quoteSpan);

            const accentBorder =
              item.status === "confirmed"
                ? "border-l-[#16a34a]"
                : item.status === "unclear"
                  ? "border-l-[#f59e0b]"
                  : "border-l-[#e11d48]";

            return (
              <article
                key={item.id}
                onMouseEnter={() => {
                  if (hasVerifiedQuote && item.quoteSpan) {
                    onHighlightQuote(item.quoteSpan, item.id, item.status);
                  }
                }}
                className={`py-5 first:pt-2 last:pb-2 pl-4 border-l-[3px] transition-[background-color] duration-150 rounded-r-[14px] ${accentBorder} ${
                  isHighlighted ? "bg-[var(--accent-soft)]/55 pr-3" : ""
                } ${item.dismissed ? "opacity-65" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[13px] font-semibold text-[var(--ink-muted)]">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <StatusBadge status={item.status} />
                      <ProvenanceBadge provenance={item.provenance} />
                      {item.status !== "confirmed" && (
                        <RiskBadge riskLevel={item.riskLevel} />
                      )}
                    </div>
                    <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {hasVerifiedQuote && item.quoteSpan && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightQuote(item.quoteSpan, item.id, item.status)
                        }
                        title="Highlight verbatim quote in Source Thread"
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-secondary)] transition-[border-color,color] duration-150 hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Locate</span>
                      </button>
                    )}

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        aria-label={`Edit ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-muted)] transition-[border-color,color] duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDismissItem(item.id, !item.dismissed)}
                      aria-label={
                        item.dismissed
                          ? `Restore ${item.title}`
                          : `Dismiss ${item.title}`
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-muted)] transition-[border-color,color] duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      {item.dismissed ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Dismiss</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-3.5 space-y-3 rounded-[16px] bg-[var(--bg-canvas)]/80 p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-[13px] font-medium text-[var(--ink-secondary)]">
                        Status
                        <select
                          value={draftStatus}
                          onChange={(e) =>
                            setDraftStatus(e.target.value as RequirementStatus)
                          }
                          className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="unclear">Unclear</option>
                          <option value="missing">Missing</option>
                        </select>
                      </label>
                      <label className="block text-[13px] font-medium text-[var(--ink-secondary)]">
                        Risk level
                        <select
                          value={draftRisk}
                          onChange={(e) =>
                            setDraftRisk(e.target.value as RiskLevel)
                          }
                          className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        >
                          <option value="high">High risk</option>
                          <option value="medium">Medium risk</option>
                          <option value="low">Low risk</option>
                        </select>
                      </label>
                    </div>

                    <label className="block text-[13px] font-medium text-[var(--ink-secondary)]">
                      Requirement detail
                      <textarea
                        rows={2}
                        value={draftDetail}
                        onChange={(e) => setDraftDetail(e.target.value)}
                        className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </label>

                    {draftStatus !== "confirmed" && (
                      <label className="block text-[13px] font-medium text-[var(--ink-secondary)]">
                        Clarifying question for client
                        <input
                          type="text"
                          value={draftQuestion}
                          onChange={(e) => setDraftQuestion(e.target.value)}
                          className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </label>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditing(item)}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-4 py-1.5 text-[13px] font-semibold text-white hover:opacity-90"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save changes</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    <p className="text-[14px] leading-relaxed text-[var(--ink-primary)]">
                      {item.detail}
                    </p>

                    {item.quoteSpan && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightQuote(item.quoteSpan, item.id, item.status)
                        }
                        className="flex w-full items-start gap-2 rounded-[12px] bg-[var(--bg-canvas)]/80 px-3.5 py-2.5 text-left text-[13px] text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--accent-soft)]/70 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                      >
                        <Quote
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                        <span className="italic [overflow-wrap:anywhere]">
                          <MediaSourceViewer anchor={item.quoteSpan.mediaAnchor} />
                          &ldquo;{item.quoteSpan.quote}&rdquo;
                        </span>
                      </button>
                    )}

                    <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
                      <strong className="font-semibold text-[var(--ink-secondary)]">
                        Why this matters:
                      </strong>{" "}
                      {item.riskRationale}
                    </p>

                    {item.clarifyingQuestion && item.status !== "confirmed" && (
                      <p className="rounded-[12px] bg-[var(--status-unclear-bg)] px-3.5 py-2 text-[13px] text-[var(--ink-primary)]">
                        <strong className="font-semibold text-[var(--status-unclear-text)]">
                          Suggested question:
                        </strong>{" "}
                        {item.clarifyingQuestion}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {gapCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <p className="text-[13px] text-[var(--ink-muted)] tabular-nums">
            {gapCount} open {gapCount === 1 ? "gap" : "gaps"} ready for rapid
            triage in Grill Mode.
          </p>
          <button
            type="button"
            onClick={onOpenGrillMode}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Flame className="h-3.5 w-3.5 text-[#ffe81a]" aria-hidden="true" />
            <span>Open Grill Mode</span>
          </button>
        </div>
      )}
    </section>
  );
}
