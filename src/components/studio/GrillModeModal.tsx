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
import type { AuditItem, RiskLevel } from "@/lib/core/schemas";
import { CATEGORY_LABELS, RiskBadge, StatusBadge } from "@/components/ui/StatusBadges";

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

  useEffect(() => {
    if (!open || !currentItem) return;
    setAnswerText(currentItem.freelancerNote?.trim() || "");
    setQuestionDraft(currentItem.clarifyingQuestion ?? "");
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open, cursor, currentItem]);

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
      : Math.min(
          100,
          Math.round(((isFinished ? total : cursor + 1) / total) * 100)
        );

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
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#14151a]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grill-mode-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl rounded-[24px] border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-md)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[var(--bg-obsidian)] text-[#ffe81a]">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="grill-mode-title"
                className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
              >
                Grill Mode rapid scope triage
              </h2>
              <p className="text-[13px] text-[var(--ink-muted)] tabular-nums">
                {total === 0
                  ? "No unresolved gaps found"
                  : isFinished
                    ? `Completed all ${total} gap items`
                    : `Question ${cursor + 1} of ${total} · Sorted by delivery risk`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[var(--bg-canvas)] px-3 py-1 text-[13px] font-semibold text-[var(--ink-primary)] tabular-nums">
              Readiness {readinessPercentage}%
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Grill Mode"
              className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Diagonal Striped Progress Bar */}
        <div className="h-2 w-full bg-[var(--bg-subtle)]">
          <div
            className="stripe-blue h-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6">
          {total === 0 ? (
            <div className="space-y-4 py-6 text-center">
              <CheckCircle2
                className="mx-auto h-10 w-10 text-[var(--status-confirmed-text)]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="font-display text-[20px] font-semibold text-[var(--ink-primary)]">
                  All requirements are already confirmed.
                </h3>
                <p className="text-[14px] text-[var(--ink-muted)]">
                  There are no unclear or missing items left to triage.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--bg-obsidian)] px-6 py-2.5 text-[14px] font-semibold text-white hover:opacity-90"
              >
                Back to workspace
              </button>
            </div>
          ) : isFinished ? (
            <div className="space-y-5 py-4 text-center">
              <Sparkles
                className="mx-auto h-10 w-10 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="font-display text-[20px] font-semibold text-[var(--ink-primary)] tabular-nums">
                  Triage complete. Scope readiness is now {readinessPercentage}%.
                </h3>
                <p className="text-[14px] text-[var(--ink-muted)]">
                  Your Draft Brief, Provenance tags, Checklist, and Client
                  Questions have been updated live.
                </p>
              </div>

              <div className="mx-auto grid max-w-md grid-cols-3 gap-3 text-center">
                <div className="rounded-[16px] bg-[var(--status-clarified-bg)] p-3.5">
                  <div className="font-display text-[22px] font-bold text-[var(--status-clarified-text)] tabular-nums">
                    {triagedStats.clarified}
                  </div>
                  <div className="text-[12px] font-medium text-[var(--status-clarified-text)]">
                    Clarified now
                  </div>
                </div>
                <div className="rounded-[16px] bg-[var(--status-unclear-bg)] p-3.5">
                  <div className="font-display text-[22px] font-bold text-[var(--status-unclear-text)] tabular-nums">
                    {triagedStats.queued}
                  </div>
                  <div className="text-[12px] font-medium text-[var(--status-unclear-text)]">
                    Queued for client
                  </div>
                </div>
                <div className="rounded-[16px] bg-[var(--bg-canvas)] p-3.5">
                  <div className="font-display text-[22px] font-bold text-[var(--ink-primary)] tabular-nums">
                    {triagedStats.dismissed}
                  </div>
                  <div className="text-[12px] font-medium text-[var(--ink-muted)]">
                    Dismissed
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--bg-obsidian)] px-6 py-2.5 text-[14px] font-semibold text-white hover:opacity-90"
              >
                Return to brief studio
              </button>
            </div>
          ) : currentItem ? (
            <div className="space-y-5">
              {/* Item Metadata */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[13px] font-semibold text-[var(--ink-muted)]">
                    {CATEGORY_LABELS[currentItem.category]}
                  </span>
                  <StatusBadge status={currentItem.status} />
                  <RiskBadge riskLevel={currentItem.riskLevel} />
                </div>
                <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                  {currentItem.title}
                </h3>
              </div>

              {/* Vague Quote */}
              {currentItem.quoteSpan && (
                <div className="flex items-start gap-2.5 rounded-[14px] bg-[var(--status-unclear-bg)] px-4 py-3 text-[13px] text-[var(--ink-primary)]">
                  <Quote
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-unclear-text)]"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-[var(--status-unclear-text)]">
                      Client wrote:{" "}
                    </span>
                    <span className="italic">
                      &ldquo;{currentItem.quoteSpan.quote}&rdquo;
                    </span>
                  </div>
                </div>
              )}

              {/* Risk Rationale */}
              <div className="rounded-[14px] bg-[var(--bg-canvas)]/80 px-4 py-3 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                <strong className="font-semibold text-[var(--ink-primary)]">
                  Why this matters:{" "}
                </strong>
                {currentItem.riskRationale}
              </div>

              {/* Quick Options */}
              {currentItem.quickOptions.length > 0 && (
                <div className="space-y-2">
                  <span className="block text-[13px] font-semibold text-[var(--ink-secondary)]">
                    Quick clarifications (select to fill)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {currentItem.quickOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={answerText === opt}
                        onClick={() => setAnswerText(opt)}
                        className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-[background-color,border-color,color] duration-150 ${
                          answerText === opt
                            ? "border-[var(--bg-obsidian)] bg-[var(--bg-obsidian)] text-white"
                            : "border-[var(--border-subtle)] bg-white text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)]"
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
                  className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
                >
                  If you already know the decision (marks as Freelancer-clarified)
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
                  placeholder="Type the confirmed requirement or select an option above (Enter to clarify)..."
                  className="w-full rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/75 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Editable Question when queuing */}
              <div className="space-y-1.5">
                <label
                  htmlFor="grill-question-input"
                  className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
                >
                  Or customize the question queued for the client
                </label>
                <input
                  id="grill-question-input"
                  type="text"
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  placeholder="Question to send to the client..."
                  className="w-full rounded-[14px] border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {/* Triage Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center gap-2">
                  {cursor > 0 && (
                    <button
                      type="button"
                      onClick={() => setCursor((prev) => Math.max(0, prev - 1))}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dismiss</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleQueue}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--status-unclear-text)] transition-opacity hover:opacity-90"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ask client</span>
                  </button>

                  <button
                    type="button"
                    disabled={!answerText.trim()}
                    onClick={handleClarify}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clarify now</span>
                  </button>
                </div>
              </div>

              <p className="text-[12px] text-[var(--ink-muted)]">
                Shortcuts: <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5">Tab</kbd> navigate ·{" "}
                <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5">Enter</kbd> clarify ·{" "}
                <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5">Esc</kbd> close
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
