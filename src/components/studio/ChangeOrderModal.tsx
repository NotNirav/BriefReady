"use client";

import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileDiff,
  Lock,
  Mail,
  Printer,
  Quote,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ProvenanceBadge } from "@/components/ui/StatusBadges";
import {
  DEFAULT_ESTIMATE_CONFIG,
  formatCurrencyRange,
  formatHourRange,
} from "@/lib/core/estimator";
import type {
  BriefState,
  ChangeOrderDraft,
  QuoteSpan,
} from "@/lib/core/schemas";
import {
  formatChangeOrderEmail,
  formatChangeOrderMarkdown,
} from "@/lib/utils/exporters";

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "briefready-brief"
  );
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

interface ChangeOrderBannerProps {
  state: BriefState;
  changeOrder: ChangeOrderDraft;
  onOpenModal: () => void;
  onDismiss: () => void;
}

export function ChangeOrderBanner({
  state,
  changeOrder,
  onOpenModal,
  onDismiss,
}: ChangeOrderBannerProps) {
  const currency =
    state.estimateConfig?.currency ??
    state.baselineSnapshot?.estimateConfig.currency ??
    DEFAULT_ESTIMATE_CONFIG.currency;

  const deltaLabel =
    changeOrder.totalDeltaMaxHours > 0
      ? `+${formatHourRange(changeOrder.totalDeltaMinHours, changeOrder.totalDeltaMaxHours)} · +${formatCurrencyRange(changeOrder.totalDeltaMinCost, changeOrder.totalDeltaMaxCost, currency)}`
      : changeOrder.timelineImpactSummary;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-4 py-3 text-[13.5px]"
    >
      <div className="flex items-start gap-2.5">
        <FileDiff
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-unclear-text)]"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold text-[var(--ink-primary)]">
            Scope expansion detected in {changeOrder.triggeredByMessageLabel} (
            {changeOrder.changes.length}{" "}
            {changeOrder.changes.length === 1 ? "change" : "changes"})
          </p>
          <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)] tabular-nums">
            Estimated delta vs. locked baseline: <strong>{deltaLabel}</strong>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenModal}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          <FileDiff className="h-3.5 w-3.5 text-[#ffe81a]" aria-hidden="true" />
          <span>Review change order</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss change order alert"
          className="rounded-full p-1 text-[var(--ink-muted)] transition-colors hover:bg-white/70"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface ChangeOrderModalProps {
  open: boolean;
  state: BriefState;
  changeOrder: ChangeOrderDraft | null;
  onClose: () => void;
  onHighlightQuote?: (span: QuoteSpan) => void;
  onRelockBaseline?: () => void;
}

export function ChangeOrderModal({
  open,
  state,
  changeOrder,
  onClose,
  onHighlightQuote,
  onRelockBaseline,
}: ChangeOrderModalProps) {
  const [copiedType, setCopiedType] = useState<"email" | "markdown" | null>(
    null
  );
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open || !changeOrder) return null;

  const currency =
    state.estimateConfig?.currency ??
    state.baselineSnapshot?.estimateConfig.currency ??
    DEFAULT_ESTIMATE_CONFIG.currency;
  const slug = slugifyFilename(state.briefSummary.projectTitle);

  const handleCopy = async (kind: "email" | "markdown") => {
    const content =
      kind === "email"
        ? formatChangeOrderEmail(state, changeOrder)
        : formatChangeOrderMarkdown(state, changeOrder);
    try {
      await navigator.clipboard.writeText(content);
      setCopyError(null);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 2200);
    } catch {
      setCopyError("Clipboard access was blocked by the browser.");
    }
  };

  const handleDownloadMarkdown = () => {
    const md = formatChangeOrderMarkdown(state, changeOrder);
    triggerDownload(md, `${slug}-change-order.md`, "text/markdown;charset=utf-8");
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-order-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-md)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="change-order-modal-title"
                className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
              >
                Change Order Addendum
              </h2>
              <ProvenanceBadge provenance="freelancer_estimated" />
            </div>
            <p className="text-[13px] text-[var(--ink-muted)]">
              Triggered by{" "}
              <strong className="text-[var(--ink-primary)]">
                {changeOrder.triggeredByMessageLabel}
              </strong>{" "}
              against your locked baseline scope.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change order modal"
            className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Delta Totals Banner */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5">
              <p className="text-[11.5px] font-semibold text-[var(--ink-muted)]">
                Added effort delta
              </p>
              <p className="mt-1 font-display text-[18px] font-bold tabular-nums text-[var(--ink-primary)]">
                {changeOrder.totalDeltaMaxHours > 0
                  ? `+${formatHourRange(changeOrder.totalDeltaMinHours, changeOrder.totalDeltaMaxHours)}`
                  : "0 hrs"}
              </p>
            </div>
            <div className="rounded-[16px] border border-[var(--status-estimated-border)] bg-[var(--status-estimated-bg)] p-3.5">
              <p className="text-[11.5px] font-semibold text-[var(--status-estimated-text)]">
                Estimated cost delta
              </p>
              <p className="mt-1 font-display text-[18px] font-bold tabular-nums text-[var(--ink-primary)]">
                {changeOrder.totalDeltaMaxCost > 0
                  ? `+${formatCurrencyRange(changeOrder.totalDeltaMinCost, changeOrder.totalDeltaMaxCost, currency)}`
                  : formatCurrencyRange(0, 0, currency)}
              </p>
            </div>
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5">
              <p className="text-[11.5px] font-semibold text-[var(--ink-muted)]">
                Timeline impact
              </p>
              <p className="mt-1 text-[13px] font-semibold text-[var(--ink-primary)]">
                {changeOrder.timelineImpactSummary}
              </p>
            </div>
          </div>

          {/* Side-by-Side Diff Cards */}
          <div className="space-y-3">
            <h3 className="font-display text-[15px] font-semibold text-[var(--ink-primary)]">
              Locked baseline vs. new client request ({changeOrder.changes.length})
            </h3>
            {changeOrder.changes.map((item) => (
              <div
                key={item.id}
                className="rounded-[18px] border border-[var(--border-subtle)] bg-white p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-[var(--ink-primary)]">
                    {item.title}
                  </p>
                  <span className="rounded-full border border-[var(--status-estimated-border)] bg-[var(--status-estimated-bg)] px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--status-estimated-text)]">
                    {item.deltaMaxHours > 0
                      ? `+${formatHourRange(item.deltaMinHours, item.deltaMaxHours)} · +${formatCurrencyRange(item.deltaMinCost, item.deltaMaxCost, currency)}`
                      : "Schedule / constraint update"}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      Locked baseline
                    </p>
                    <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                      {item.baselineText}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)]/60 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--status-unclear-text)]">
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      <span>New client request</span>
                    </p>
                    <p className="mt-1 text-[13px] font-medium text-[var(--ink-primary)]">
                      {item.newRequestText}
                    </p>
                  </div>
                </div>

                {item.triggerQuote?.verified && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-canvas)] px-3 py-2 text-[12.5px]">
                    <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                      <Quote
                        className="h-3.5 w-3.5 shrink-0 text-[var(--status-confirmed-text)]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>{item.triggerMessageLabel}:</strong> &ldquo;
                        {item.triggerQuote.quote}&rdquo;
                      </span>
                    </span>
                    {onHighlightQuote && (
                      <button
                        type="button"
                        onClick={() => {
                          onHighlightQuote(item.triggerQuote!);
                          onClose();
                        }}
                        className="text-[12px] font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        Jump to quote
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {copyError && (
            <p className="text-[12.5px] font-medium text-[var(--status-missing-text)]">
              {copyError}
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy("email")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              {copiedType === "email" ? (
                <Check className="h-3.5 w-3.5 text-[#79eca8]" aria-hidden="true" />
              ) : (
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedType === "email"
                  ? "Email copied"
                  : "Copy change-order email"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download .md addendum</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy("markdown")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)]"
            >
              {copiedType === "markdown" ? (
                <Check
                  className="h-3.5 w-3.5 text-[var(--status-confirmed-text)]"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedType === "markdown" ? "Copied MD" : "Copy MD"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
          </div>

          {onRelockBaseline && (
            <button
              type="button"
              onClick={() => {
                onRelockBaseline();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--status-confirmed-text)] transition-opacity hover:opacity-90"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Update locked baseline</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
