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
} from "@/lib/schemas";
import {
  CATEGORY_LABELS,
  ProvenanceBadge,
  RiskBadge,
  StatusBadge,
} from "./StatusBadges";

type StatusFilter = "all" | RequirementStatus | "dismissed";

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
  onHighlightQuote,
  onUpdateItem,
  onDismissItem,
  onOpenGrillMode,
}: AuditListProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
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
        nextProvenance === "freelancer_clarified" ? cleanDetail : item.freelancerNote,
    });
    setEditingId(null);
  };

  const filterButtons: Array<{
    key: StatusFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All Active", count: counts.all },
    { key: "unclear", label: "Unclear", count: counts.unclear },
    { key: "missing", label: "Missing", count: counts.missing },
    { key: "confirmed", label: "Confirmed", count: counts.confirmed },
    ...(counts.dismissed > 0
      ? [{ key: "dismissed" as const, label: "Dismissed", count: counts.dismissed }]
      : []),
  ];

  return (
    <section aria-label="Requirement Audit List" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warm-border bg-sand/45 p-4">
        <div>
          <h3 className="text-base font-semibold text-charcoal">
            Fact-Verified Requirement Audit
          </h3>
          <p className="text-xs text-charcoal-muted">
            Click any quoted item to highlight its exact verbatim source on the left.
          </p>
        </div>

        {gapCount > 0 && (
          <button
            type="button"
            onClick={onOpenGrillMode}
            className="inline-flex items-center gap-2 rounded-xl bg-[#96522F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#7F4324] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#96522F]"
          >
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>Start Grill Mode ({gapCount} {gapCount === 1 ? "gap" : "gaps"})</span>
          </button>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter audit items">
        {filterButtons.map((btn) => {
          const active = filter === btn.key;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => setFilter(btn.key)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-bronze ${
                active
                  ? "border-charcoal bg-charcoal text-paper"
                  : "border-warm-border bg-paper text-charcoal-muted hover:bg-sand/60 hover:text-charcoal"
              }`}
            >
              <span>{btn.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                  active ? "bg-paper/20 text-paper" : "bg-sand text-charcoal"
                }`}
              >
                {btn.count}
              </span>
            </button>
          );
        })}
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-warm-border bg-cream/40 p-8 text-center">
          <p className="text-sm font-medium text-charcoal">
            No requirements match this filter.
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">
            Switch filters above or paste a client reply to resolve remaining gaps.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const isHighlighted = highlightedSpan?.itemId === item.id;
            const isEditing = editingId === item.id;
            const hasVerifiedQuote = Boolean(item.quoteSpan);

            return (
              <article
                key={item.id}
                onMouseEnter={() => {
                  if (hasVerifiedQuote && item.quoteSpan) {
                    onHighlightQuote(item.quoteSpan, item.id, item.status);
                  }
                }}
                className={`rounded-xl border bg-paper p-4 transition-all ${
                  isHighlighted
                    ? "border-bronze ring-1 ring-bronze shadow-sm"
                    : "border-warm-border hover:border-bronze/60"
                } ${item.dismissed ? "opacity-75" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <StatusBadge status={item.status} />
                      <ProvenanceBadge provenance={item.provenance} />
                      {item.status !== "confirmed" && (
                        <RiskBadge riskLevel={item.riskLevel} />
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-charcoal">
                      {item.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {hasVerifiedQuote && item.quoteSpan && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightQuote(item.quoteSpan, item.id, item.status)
                        }
                        title="Highlight verbatim quote in Source Thread"
                        className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-cream px-2 py-1 text-xs font-medium text-charcoal hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-2 py-1 text-xs font-medium text-charcoal-muted hover:bg-sand/60 hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-2 py-1 text-xs font-medium text-charcoal-muted hover:bg-sand/60 hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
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
                  <div className="mt-3 space-y-3 rounded-lg border border-warm-border bg-cream/60 p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-medium text-charcoal">
                        Status
                        <select
                          value={draftStatus}
                          onChange={(e) =>
                            setDraftStatus(e.target.value as RequirementStatus)
                          }
                          className="mt-1 w-full rounded-lg border border-warm-border bg-paper px-2.5 py-1.5 text-xs text-charcoal focus:border-bronze focus:outline-none"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="unclear">Unclear</option>
                          <option value="missing">Missing</option>
                        </select>
                      </label>
                      <label className="block text-xs font-medium text-charcoal">
                        Risk Level
                        <select
                          value={draftRisk}
                          onChange={(e) =>
                            setDraftRisk(e.target.value as RiskLevel)
                          }
                          className="mt-1 w-full rounded-lg border border-warm-border bg-paper px-2.5 py-1.5 text-xs text-charcoal focus:border-bronze focus:outline-none"
                        >
                          <option value="high">High Risk</option>
                          <option value="medium">Medium Risk</option>
                          <option value="low">Low Risk</option>
                        </select>
                      </label>
                    </div>

                    <label className="block text-xs font-medium text-charcoal">
                      Requirement Detail
                      <textarea
                        rows={2}
                        value={draftDetail}
                        onChange={(e) => setDraftDetail(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-warm-border bg-paper px-3 py-2 text-xs text-charcoal focus:border-bronze focus:outline-none"
                      />
                    </label>

                    {draftStatus !== "confirmed" && (
                      <label className="block text-xs font-medium text-charcoal">
                        Clarifying Question for Client
                        <input
                          type="text"
                          value={draftQuestion}
                          onChange={(e) => setDraftQuestion(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs text-charcoal focus:border-bronze focus:outline-none"
                        />
                      </label>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal-muted hover:text-charcoal"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditing(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-charcoal px-3 py-1.5 text-xs font-medium text-paper hover:opacity-90"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    <p className="text-sm text-charcoal">{item.detail}</p>

                    {item.quoteSpan && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightQuote(item.quoteSpan, item.id, item.status)
                        }
                        className="flex w-full items-start gap-2 rounded-lg border border-warm-border/80 bg-cream/70 px-3 py-2 text-left text-xs text-charcoal-muted transition hover:border-bronze hover:bg-sand/50 focus-visible:outline-2 focus-visible:outline-bronze"
                      >
                        <Quote
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bronze"
                          aria-hidden="true"
                        />
                        <span className="italic">
                          &ldquo;{item.quoteSpan.quote}&rdquo;
                        </span>
                      </button>
                    )}

                    <p className="text-xs leading-relaxed text-charcoal-muted">
                      <strong className="font-medium text-charcoal">
                        Why this matters:
                      </strong>{" "}
                      {item.riskRationale}
                    </p>

                    {item.clarifyingQuestion && item.status !== "confirmed" && (
                      <p className="rounded-lg border border-unclear-border/70 bg-unclear-bg/40 px-3 py-1.5 text-xs text-charcoal">
                        <strong className="font-semibold text-unclear-text">
                          Suggested Question:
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
    </section>
  );
}
