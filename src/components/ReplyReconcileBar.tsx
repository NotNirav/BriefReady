"use client";

import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { MAX_MESSAGE_LENGTH } from "@/lib/apiContracts";
import { SAMPLE_PRESETS } from "@/lib/samplePresets";
import type {
  ClientMessage,
  ProjectDomain,
  ReconciliationSummary,
} from "@/lib/schemas";

interface ReplyReconcileBarProps {
  messages: ClientMessage[];
  domain: ProjectDomain;
  isReconciling: boolean;
  reconciliationSummary: ReconciliationSummary | null;
  onDismissSummary: () => void;
  onReconcile: (replyText: string) => Promise<ReconciliationSummary | null>;
}

export function ReplyReconcileBar({
  messages,
  domain,
  isReconciling,
  reconciliationSummary,
  onDismissSummary,
  onReconcile,
}: ReplyReconcileBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [replyText, setReplyText] = useState("");

  const matchingSampleReply = useMemo(() => {
    const initialRaw = messages[0]?.rawText?.trim() ?? "";
    const exactMatch = SAMPLE_PRESETS.find(
      (preset) => preset.rawText.trim() === initialRaw
    );
    if (exactMatch) return exactMatch.sampleFollowUpReply;
    const domainMatch = SAMPLE_PRESETS.find(
      (preset) => preset.domain === domain
    );
    return domainMatch?.sampleFollowUpReply ?? SAMPLE_PRESETS[0]?.sampleFollowUpReply ?? "";
  }, [messages, domain]);

  const isOverLimit = replyText.length > MAX_MESSAGE_LENGTH;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || isOverLimit || isReconciling) return;
    const result = await onReconcile(replyText);
    if (result) {
      setReplyText("");
      setExpanded(false);
    }
  };

  return (
    <div className="space-y-3">
      {reconciliationSummary && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-2 rounded-xl border border-confirmed-border bg-confirmed-bg px-3.5 py-2.5 text-xs text-confirmed-text"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Reply Reconciled</p>
              <p className="mt-0.5 text-charcoal">
                {reconciliationSummary.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissSummary}
            aria-label="Dismiss reconciliation summary"
            className="rounded p-1 text-charcoal-muted hover:bg-paper/60"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-warm-border bg-paper px-3.5 py-2.5 text-xs font-semibold text-charcoal transition hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
      >
        <span className="inline-flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-bronze" aria-hidden="true" />
          <span>Paste Client Follow-Up Reply</span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-charcoal-muted" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-charcoal-muted" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <form
          onSubmit={handleSubmit}
          className="space-y-2.5 rounded-xl border border-warm-border bg-paper p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="follow-up-reply-input"
              className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted"
            >
              Client Reply #{messages.length}
            </label>
            {matchingSampleReply && (
              <button
                type="button"
                onClick={() => setReplyText(matchingSampleReply)}
                className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-cream px-2 py-1 text-[11px] font-medium text-[#96522F] hover:border-[#96522F]"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Load Sample Reply</span>
              </button>
            )}
          </div>

          <textarea
            id="follow-up-reply-input"
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Paste the client's follow-up answers here to resolve open gaps with verified quotes..."
            className="w-full rounded-lg border border-warm-border bg-cream/50 px-3 py-2 text-xs leading-relaxed text-charcoal placeholder:text-charcoal-muted/70 focus:border-bronze focus:bg-paper focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] ${
                isOverLimit
                  ? "font-semibold text-missing-text"
                  : "text-charcoal-muted"
              }`}
            >
              {replyText.length.toLocaleString()} /{" "}
              {MAX_MESSAGE_LENGTH.toLocaleString()}
            </span>

            <button
              type="submit"
              disabled={isReconciling || !replyText.trim() || isOverLimit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#96522F] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7F4324] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isReconciling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Reconciling...</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reconcile Reply</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
