"use client";

import {
  Check,
  Copy,
  Edit3,
  Mail,
  MessageCircle,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  formatEmailQuestions,
  formatWhatsAppQuestions,
  type OutreachTone,
} from "@/lib/utils/exporters";
import type { AuditItem, BriefState, RiskLevel } from "@/lib/core/schemas";
import { CATEGORY_LABELS, RiskBadge } from "@/components/ui/StatusBadges";

type QuestionChannel = "email" | "whatsapp";

const RISK_ORDER: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

interface ClientQuestionsPanelProps {
  state: BriefState;
  onUpdateQuestion: (itemId: string, question: string) => void;
}

export function ClientQuestionsPanel({
  state,
  onUpdateQuestion,
}: ClientQuestionsPanelProps) {
  const [channel, setChannel] = useState<QuestionChannel>("email");
  const [tone, setTone] = useState<OutreachTone>("friendly");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [copied, setCopied] = useState(false);

  const rankedQuestions = useMemo(() => {
    return state.auditItems
      .filter(
        (item) =>
          !item.dismissed &&
          (item.status === "unclear" || item.status === "missing") &&
          Boolean(item.clarifyingQuestion?.trim())
      )
      .sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]);
  }, [state.auditItems]);

  const formattedMessage = useMemo(() => {
    return channel === "email"
      ? formatEmailQuestions(state, tone)
      : formatWhatsAppQuestions(state, tone);
  }, [channel, tone, state]);

  const handleCopyFormatted = async () => {
    try {
      await navigator.clipboard.writeText(formattedMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  const startEdit = (item: AuditItem) => {
    setEditingId(item.id);
    setDraftQuestion(item.clarifyingQuestion ?? "");
  };

  const saveEdit = (itemId: string) => {
    if (draftQuestion.trim()) {
      onUpdateQuestion(itemId, draftQuestion.trim());
    }
    setEditingId(null);
  };

  return (
    <section aria-label="Client Follow-Up Questions" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
            Risk-ranked client questions ({rankedQuestions.length})
          </h2>
          <p className="mt-0.5 text-[14px] text-[var(--ink-muted)]">
            Ordered High to Low delivery risk. Edit any question before copying
            the outreach draft.
          </p>
        </div>

        {/* Connected Segmented Channel + Tone Switchers */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
            role="radiogroup"
            aria-label="Outreach tone"
          >
            {(
              [
                ["friendly", "Friendly"],
                ["direct", "Direct"],
                ["formal", "Formal"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={tone === value}
                onClick={() => setTone(value)}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-[background-color,color] duration-150 ${
                  tone === value
                    ? "bg-white text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
            role="radiogroup"
            aria-label="Message format"
          >
            <button
              type="button"
              role="radio"
              aria-checked={channel === "email"}
              onClick={() => setChannel("email")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-[background-color,color] duration-150 ${
                channel === "email"
                  ? "bg-[var(--bg-obsidian)] text-white"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Email</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={channel === "whatsapp"}
              onClick={() => setChannel("whatsapp")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-[background-color,color] duration-150 ${
                channel === "whatsapp"
                  ? "bg-[var(--bg-obsidian)] text-white"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp / Slack</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editable Question Rows */}
      {rankedQuestions.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)]/50 p-6 text-center">
          <p className="font-display text-[16px] font-semibold text-[var(--status-confirmed-text)]">
            Zero open questions remaining.
          </p>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            Every active requirement is confirmed or clarified. You are ready to
            export the project brief.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-[var(--border-subtle)]">
          {rankedQuestions.map((item, idx) => {
            const isEditing = editingId === item.id;
            return (
              <li key={item.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--ink-primary)] tabular-nums">
                      {idx + 1}
                    </span>
                    <RiskBadge riskLevel={item.riskLevel} />
                    <span className="text-[13px] font-medium text-[var(--ink-muted)]">
                      {CATEGORY_LABELS[item.category]} · {item.title}
                    </span>
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label={`Edit question for ${item.title}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2.5">
                    <textarea
                      rows={2}
                      value={draftQuestion}
                      onChange={(e) => setDraftQuestion(e.target.value)}
                      aria-label={`Question for ${item.title}`}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="w-full rounded-[12px] border border-[var(--accent-primary)] bg-white px-3.5 py-2 text-[14px] text-[var(--ink-primary)] focus:outline-none"
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] font-medium text-[var(--ink-muted)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[13px] font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save question</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 pl-8 text-[14px] leading-relaxed text-[var(--ink-primary)]">
                    {item.clarifyingQuestion}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* Ready-to-Send Formatted Draft */}
      <div className="rounded-[18px] bg-[var(--bg-canvas)]/80 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-[15px] font-semibold text-[var(--ink-primary)]">
            {channel === "email"
              ? "Ready-to-send email draft"
              : "Ready-to-send WhatsApp / Slack draft"}
          </h3>
          <button
            type="button"
            onClick={handleCopyFormatted}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-1.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied draft</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Copy {channel === "email" ? "email" : "chat"} questions
                </span>
              </>
            )}
          </button>
        </div>

        <pre className="whitespace-pre-wrap break-words rounded-[14px] border border-[var(--border-subtle)] bg-white p-4 font-sans text-[13px] leading-relaxed text-[var(--ink-primary)]">
          {formattedMessage}
        </pre>
        <span className="sr-only" aria-live="polite">
          {copied ? "Client questions copied to clipboard." : ""}
        </span>
      </div>
    </section>
  );
}
