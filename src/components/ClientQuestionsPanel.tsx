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
} from "@/lib/exporters";
import type { AuditItem, BriefState, RiskLevel } from "@/lib/schemas";
import { CATEGORY_LABELS, RiskBadge } from "./StatusBadges";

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
      ? formatEmailQuestions(state)
      : formatWhatsAppQuestions(state);
  }, [channel, state]);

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
    <section aria-label="Client Follow-Up Questions" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warm-border bg-sand/45 p-4">
        <div>
          <h3 className="text-base font-semibold text-charcoal">
            Risk-Ranked Client Questions ({rankedQuestions.length})
          </h3>
          <p className="text-xs text-charcoal-muted">
            Ordered High → Medium → Low delivery risk. Edit any question before
            copying.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-warm-border bg-paper p-1"
          role="group"
          aria-label="Message format"
        >
          <button
            type="button"
            onClick={() => setChannel("email")}
            aria-pressed={channel === "email"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              channel === "email"
                ? "bg-charcoal text-paper"
                : "text-charcoal-muted hover:text-charcoal"
            }`}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Email</span>
          </button>
          <button
            type="button"
            onClick={() => setChannel("whatsapp")}
            aria-pressed={channel === "whatsapp"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              channel === "whatsapp"
                ? "bg-charcoal text-paper"
                : "text-charcoal-muted hover:text-charcoal"
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp / Slack</span>
          </button>
        </div>
      </div>

      {/* Individual editable question cards */}
      {rankedQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-confirmed-border bg-confirmed-bg/25 p-6 text-center">
          <p className="text-sm font-semibold text-confirmed-text">
            Zero open questions remaining!
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">
            Every active requirement is confirmed or clarified. You are ready to
            export the project brief.
          </p>
        </div>
      ) : (
        <ol className="space-y-2.5">
          {rankedQuestions.map((item, idx) => {
            const isEditing = editingId === item.id;
            return (
              <li
                key={item.id}
                className="rounded-xl border border-warm-border bg-paper p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sand text-[11px] font-semibold text-charcoal">
                      {idx + 1}
                    </span>
                    <RiskBadge riskLevel={item.riskLevel} />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <span className="text-xs font-medium text-charcoal-muted">
                      — {item.title}
                    </span>
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label={`Edit question for ${item.title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-2.5 py-1 text-xs font-medium text-charcoal-muted hover:bg-sand/60 hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2">
                    <textarea
                      rows={2}
                      value={draftQuestion}
                      onChange={(e) => setDraftQuestion(e.target.value)}
                      aria-label={`Question for ${item.title}`}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="w-full rounded-lg border border-bronze bg-paper px-3 py-2 text-sm text-charcoal focus:outline-none"
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal-muted"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-charcoal px-3 py-1.5 text-xs font-medium text-paper"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Question</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-charcoal">
                    {item.clarifyingQuestion}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* Ready-to-send formatted preview */}
      <div className="rounded-xl border border-warm-border bg-cream/70 p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
            {channel === "email"
              ? "Ready-to-Send Email Draft"
              : "Ready-to-Send WhatsApp / Slack Draft"}
          </h4>
          <button
            type="button"
            onClick={handleCopyFormatted}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#96522F] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7F4324] focus-visible:outline-2 focus-visible:outline-[#96522F]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied Draft!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Copy {channel === "email" ? "Email" : "Chat"} Questions
                </span>
              </>
            )}
          </button>
        </div>

        <pre className="whitespace-pre-wrap break-words rounded-lg border border-warm-border bg-paper p-3.5 font-sans text-xs leading-relaxed text-charcoal">
          {formattedMessage}
        </pre>
        <span className="sr-only" aria-live="polite">
          {copied ? "Client questions copied to clipboard." : ""}
        </span>
      </div>
    </section>
  );
}
