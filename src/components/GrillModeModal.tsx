"use client";

import {
  CheckCircle2,
  ChevronLeft,
  EyeOff,
  Flame,
  HelpCircle,
  Quote,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AuditItem, RiskLevel } from "@/lib/schemas";
import { CATEGORY_LABELS, RiskBadge, StatusBadge } from "./StatusBadges";

const RISK_ORDER: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function sortGapItemsForGrill(auditItems: AuditItem[]): AuditItem[] {
  return auditItems
    .filter(
      (item) =>
        !item.dismissed &&
        (item.status === "unclear" || item.status === "missing")
    )
    .sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]);
}

interface GrillModeModalProps {
  open: boolean;
  auditItems: AuditItem[];
  readinessPercentage: number;
  onClose: () => void;
  onClarify: (itemId: string, answerText: string) => void;
  onQueueForClient: (itemId: string, customQuestion?: string) => void;
  onDismiss: (itemId: string) => void;
}

export function GrillModeModal({
  open,
  auditItems,
  readinessPercentage,
  onClose,
  onClarify,
  onQueueForClient,
  onDismiss,
}: GrillModeModalProps) {
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [questionDraft, setQuestionDraft] = useState("");
  const [triagedStats, setTriagedStats] = useState({
    clarified: 0,
    queued: 0,
    dismissed: 0,
  });

  const modalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef(false);

  const itemsById = useMemo(
    () => new Map(auditItems.map((item) => [item.id, item])),
    [auditItems]
  );

  // Initialize a stable queue snapshot when opening the modal
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const sorted = sortGapItemsForGrill(auditItems);
      const ids = sorted.map((item) => item.id);
      setQueueIds(ids);
      setCursor(0);
      setTriagedStats({ clarified: 0, queued: 0, dismissed: 0 });
      const first = sorted[0];
      setAnswerText("");
      setQuestionDraft(first?.clarifyingQuestion ?? "");
    }
    wasOpenRef.current = open;
  }, [open, auditItems]);

  const currentItem =
    cursor < queueIds.length ? itemsById.get(queueIds[cursor]) ?? null : null;
  const isFinished = queueIds.length > 0 && cursor >= queueIds.length;

  // Sync draft question when cursor changes
  useEffect(() => {
    if (!open || !currentItem) return;
    setAnswerText(
      currentItem.freelancerNote?.trim() || ""
    );
    setQuestionDraft(currentItem.clarifyingQuestion ?? "");
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open, cursor, currentItem]);

  // Keyboard navigation: Esc to close & Tab focus trap inside modal
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const total = queueIds.length;
  const progressPercent =
    total === 0
      ? 100
      : Math.min(100, Math.round(((isFinished ? total : cursor + 1) / total) * 100));

  const advance = () => {
    setCursor((prev) => prev + 1);
  };

  const handleClarify = () => {
    if (!currentItem || !answerText.trim()) return;
    onClarify(currentItem.id, answerText.trim());
    setTriagedStats((prev) => ({ ...prev, clarified: prev.clarified + 1 }));
    advance();
  };

  const handleQueue = () => {
    if (!currentItem) return;
    onQueueForClient(currentItem.id, questionDraft.trim() || undefined);
    setTriagedStats((prev) => ({ ...prev, queued: prev.queued + 1 }));
    advance();
  };

  const handleDismiss = () => {
    if (!currentItem) return;
    onDismiss(currentItem.id);
    setTriagedStats((prev) => ({ ...prev, dismissed: prev.dismissed + 1 }));
    advance();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grill-mode-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl rounded-2xl border border-warm-border bg-paper shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-warm-border bg-sand/70 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#96522F] text-white">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="grill-mode-title"
                className="text-base font-semibold text-charcoal"
              >
                /grill-me Rapid Scope Triage
              </h2>
              <p className="text-xs text-charcoal-muted">
                {total === 0
                  ? "No unresolved gaps found"
                  : isFinished
                    ? `Completed all ${total} gap items`
                    : `Question ${cursor + 1} of ${total} • Sorted by delivery risk`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full border border-warm-border bg-paper px-2.5 py-1 text-xs font-semibold text-charcoal">
              Readiness: {readinessPercentage}%
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Grill Mode"
              className="rounded-lg p-1.5 text-charcoal-muted hover:bg-paper hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 w-full bg-sand">
          <div
            className="h-full bg-bronze transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6">
          {total === 0 ? (
            <div className="space-y-4 py-6 text-center">
              <CheckCircle2
                className="mx-auto h-10 w-10 text-confirmed-text"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-charcoal">
                  All requirements are already confirmed!
                </h3>
                <p className="text-sm text-charcoal-muted">
                  There are no unclear or missing items left to triage.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-charcoal px-5 py-2 text-sm font-semibold text-paper hover:opacity-90"
              >
                Back to Workspace
              </button>
            </div>
          ) : isFinished ? (
            <div className="space-y-5 py-4 text-center">
              <Sparkles
                className="mx-auto h-10 w-10 text-bronze"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-charcoal">
                  Triage Complete — Scope Readiness is now {readinessPercentage}%
                </h3>
                <p className="text-sm text-charcoal-muted">
                  Your Draft Brief, Provenance tags, Checklist, and Client
                  Questions have been updated live.
                </p>
              </div>

              <div className="mx-auto grid max-w-md grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border border-clarified-border bg-clarified-bg p-3">
                  <div className="text-lg font-semibold text-clarified-text">
                    {triagedStats.clarified}
                  </div>
                  <div className="text-[11px] font-medium text-clarified-text">
                    Clarified Now
                  </div>
                </div>
                <div className="rounded-xl border border-unclear-border bg-unclear-bg p-3">
                  <div className="text-lg font-semibold text-unclear-text">
                    {triagedStats.queued}
                  </div>
                  <div className="text-[11px] font-medium text-unclear-text">
                    Queued for Client
                  </div>
                </div>
                <div className="rounded-xl border border-warm-border bg-sand/60 p-3">
                  <div className="text-lg font-semibold text-charcoal">
                    {triagedStats.dismissed}
                  </div>
                  <div className="text-[11px] font-medium text-charcoal-muted">
                    Dismissed
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-charcoal px-5 py-2.5 text-sm font-semibold text-paper hover:opacity-90 focus-visible:outline-2 focus-visible:outline-bronze"
              >
                Return to Brief Workspace
              </button>
            </div>
          ) : currentItem ? (
            <div className="space-y-5">
              {/* Item Metadata */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    {CATEGORY_LABELS[currentItem.category]}
                  </span>
                  <StatusBadge status={currentItem.status} />
                  <RiskBadge riskLevel={currentItem.riskLevel} />
                </div>
                <h3 className="text-lg font-semibold text-charcoal">
                  {currentItem.title}
                </h3>
              </div>

              {/* Vague Quote (if unclear) */}
              {currentItem.quoteSpan && (
                <div className="flex items-start gap-2 rounded-xl border border-unclear-border bg-unclear-bg/55 px-4 py-3 text-xs text-charcoal">
                  <Quote
                    className="mt-0.5 h-4 w-4 shrink-0 text-unclear-text"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-unclear-text">
                      Client wrote:{" "}
                    </span>
                    <span className="italic">
                      &ldquo;{currentItem.quoteSpan.quote}&rdquo;
                    </span>
                  </div>
                </div>
              )}

              {/* Risk Rationale */}
              <div className="rounded-xl border border-warm-border bg-cream/70 px-4 py-3 text-xs leading-relaxed text-charcoal-muted">
                <strong className="font-semibold text-charcoal">
                  Why this matters:{" "}
                </strong>
                {currentItem.riskRationale}
              </div>

              {/* Quick Options Chips */}
              {currentItem.quickOptions.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    Quick Clarifications (click to fill)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {currentItem.quickOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={answerText === opt}
                        onClick={() => setAnswerText(opt)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-[#96522F] ${
                          answerText === opt
                            ? "border-[#96522F] bg-[#96522F] text-white"
                            : "border-warm-border bg-cream text-charcoal hover:border-[#96522F]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Free-text Answer Box */}
              <div className="space-y-1.5">
                <label
                  htmlFor="grill-answer-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted"
                >
                  If you already know the decision (marks as Freelancer-Clarified)
                </label>
                <input
                  id="grill-answer-input"
                  ref={inputRef}
                  type="text"
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && answerText.trim()) {
                      e.preventDefault();
                      handleClarify();
                    }
                  }}
                  placeholder="Type the confirmed requirement or click a chip above (press Enter to clarify)..."
                  className="w-full rounded-xl border border-warm-border bg-cream/50 px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal-muted/70 focus:border-bronze focus:bg-paper focus:outline-none"
                />
              </div>

              {/* Editable Question when queuing */}
              <div className="space-y-1.5">
                <label
                  htmlFor="grill-question-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted"
                >
                  Or customize the question queued for the client
                </label>
                <input
                  id="grill-question-input"
                  type="text"
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  placeholder="Question to send to the client..."
                  className="w-full rounded-xl border border-warm-border bg-paper px-3.5 py-2 text-xs text-charcoal focus:border-bronze focus:outline-none"
                />
              </div>

              {/* 3 Explicit Triage Actions + Back */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-warm-border pt-4">
                <div className="flex items-center gap-2">
                  {cursor > 0 && (
                    <button
                      type="button"
                      onClick={() => setCursor((prev) => Math.max(0, prev - 1))}
                      className="inline-flex items-center gap-1 rounded-xl border border-warm-border bg-paper px-3 py-2 text-xs font-medium text-charcoal-muted hover:text-charcoal"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-paper px-3 py-2 text-xs font-medium text-charcoal-muted hover:bg-sand/70 hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Not Applicable (Dismiss)</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleQueue}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-unclear-border bg-unclear-bg px-3.5 py-2 text-xs font-semibold text-unclear-text hover:opacity-90 focus-visible:outline-2 focus-visible:outline-bronze"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ask Client (Queue Question)</span>
                  </button>

                  <button
                    type="button"
                    disabled={!answerText.trim()}
                    onClick={handleClarify}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-charcoal px-4 py-2 text-xs font-semibold text-paper transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-bronze"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>I Know This (Clarify Now)</span>
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-charcoal-muted">
                Keyboard shortcuts: <kbd className="rounded border border-warm-border bg-sand px-1">Tab</kbd> to navigate •{" "}
                <kbd className="rounded border border-warm-border bg-sand px-1">Enter</kbd> in answer box to clarify •{" "}
                <kbd className="rounded border border-warm-border bg-sand px-1">Esc</kbd> to close
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
