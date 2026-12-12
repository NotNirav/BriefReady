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
import { MAX_MESSAGE_LENGTH } from "@/lib/core/apiContracts";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import { useAttachment } from "@/hooks/useAttachment";
import { AttachmentDropzone } from "./AttachmentDropzone";
import type {
  ClientMessage,
  MediaMetadata,
  ProjectDomain,
  ReconciliationSummary,
} from "@/lib/core/schemas";

interface ReplyReconcileBarProps {
  messages: ClientMessage[];
  domain: ProjectDomain;
  isReconciling: boolean;
  reconciliationSummary: ReconciliationSummary | null;
  onDismissSummary: () => void;
  onReconcile: (replyText: string, mediaMetadata?: MediaMetadata) => Promise<ReconciliationSummary | null>;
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
    return (
      domainMatch?.sampleFollowUpReply ??
      SAMPLE_PRESETS[0]?.sampleFollowUpReply ??
      ""
    );
  }, [messages, domain]);

  const upload = useAttachment(replyText, isReconciling);
  const { isOverLimit } = upload;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upload.canSubmit) return;
    const result = await onReconcile(upload.message.rawText, upload.message.mediaMetadata);
    if (result) {
      upload.reset();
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
          className="flex items-start justify-between gap-2 rounded-[14px] border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-confirmed-text)]"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Reply reconciled</p>
              <p className="mt-0.5 text-[var(--ink-primary)]">
                {reconciliationSummary.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissSummary}
            aria-label="Dismiss reconciliation summary"
            className="rounded-full p-1 text-[var(--ink-muted)] transition-colors hover:bg-white/70"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[border-color,color] duration-150 hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
      >
        <span className="inline-flex items-center gap-2">
          <MessageSquarePlus
            className="h-4 w-4 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <span>Paste or attach a client reply</span>
        </span>
        {expanded ? (
          <ChevronUp
            className="h-4 w-4 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            className="h-4 w-4 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
        )}
      </button>

      {expanded && (
        <form
          onSubmit={handleSubmit}
          {...upload.dropProps}
          className="space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-white p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="follow-up-reply-input"
              className="text-[13px] font-semibold text-[var(--ink-secondary)] tabular-nums"
            >
              Client Reply #{messages.length}
            </label>
            {matchingSampleReply && (
              <button
                type="button"
                disabled={isReconciling}
                onClick={() => {
                  upload.reset();
                  setReplyText(matchingSampleReply);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent-primary)] transition-colors hover:border-[var(--accent-primary)]"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Load sample reply</span>
              </button>
            )}
          </div>

          <textarea
            id="follow-up-reply-input"
            rows={4}
            value={replyText}
            disabled={isReconciling}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Paste the client's follow-up answers here to resolve open gaps with verified quotes..."
            className="w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-[13px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/75 transition-[border-color,background-color] duration-150 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
          />

          <AttachmentDropzone upload={upload} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[12px] tabular-nums ${
                isOverLimit
                  ? "font-semibold text-[var(--status-missing-text)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {upload.message.rawText.length.toLocaleString()} /{" "}
              {MAX_MESSAGE_LENGTH.toLocaleString()}
            </span>

            <button
              type="submit"
              disabled={!upload.canSubmit}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-1.5 text-[13px] font-semibold text-white transition-[opacity] duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isReconciling ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Reconciling...</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reconcile reply</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
