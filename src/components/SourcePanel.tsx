"use client";

import { Lock, MessageSquareText, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import type { HighlightedSpan } from "@/hooks/useBriefState";
import type { ClientMessage } from "@/lib/schemas";

export interface SplitTextResult {
  before: string;
  match: string;
  after: string;
  hasMatch: boolean;
}

export function splitTextAtSpan(
  rawText: string,
  span: HighlightedSpan | null,
  messageIndex: number
): SplitTextResult {
  if (
    !span ||
    span.messageIndex !== messageIndex ||
    span.start < 0 ||
    span.end <= span.start ||
    span.end > rawText.length
  ) {
    return { before: rawText, match: "", after: "", hasMatch: false };
  }

  return {
    before: rawText.slice(0, span.start),
    match: rawText.slice(span.start, span.end),
    after: rawText.slice(span.end),
    hasMatch: true,
  };
}

function formatMessageTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

interface SourcePanelProps {
  messages: ClientMessage[];
  highlightedSpan: HighlightedSpan | null;
  onClearHighlight?: () => void;
  replyReconcileSlot?: React.ReactNode;
}

export function SourcePanel({
  messages,
  highlightedSpan,
  onClearHighlight,
  replyReconcileSlot,
}: SourcePanelProps) {
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (highlightedSpan && markRef.current) {
      markRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [highlightedSpan]);

  return (
    <aside
      aria-label="Locked Client Source Messages"
      className="flex flex-col rounded-2xl border border-warm-border bg-paper shadow-xs lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-warm-border bg-sand/60 px-5 py-4 rounded-t-2xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-warm-border bg-paper text-bronze">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-charcoal">
              Client Source Thread
            </h2>
            <p className="text-xs text-charcoal-muted">
              Read-only verbatim record ({messages.length}{" "}
              {messages.length === 1 ? "message" : "messages"})
            </p>
          </div>
        </div>

        <span
          title="Original client words are locked and never altered"
          className="inline-flex items-center gap-1 rounded-full border border-warm-border bg-paper px-2.5 py-1 text-[11px] font-medium text-charcoal-muted"
        >
          <Lock className="h-3 w-3 text-bronze" aria-hidden="true" />
          <span>Locked</span>
        </span>
      </div>

      {highlightedSpan && (
        <div className="flex items-center justify-between gap-2 border-b border-warm-border bg-cream/80 px-5 py-2 text-xs text-charcoal-muted">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-bronze" aria-hidden="true" />
            <span className="truncate">
              Highlighting quote in{" "}
              <strong className="font-medium text-charcoal">
                {messages[highlightedSpan.messageIndex]?.label ??
                  `Message #${highlightedSpan.messageIndex}`}
              </strong>
            </span>
          </span>
          {onClearHighlight && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="shrink-0 rounded px-1.5 py-0.5 text-xs font-medium text-[#96522F] hover:bg-sand focus-visible:outline-2 focus-visible:outline-bronze"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.map((msg) => {
          const split = splitTextAtSpan(msg.rawText, highlightedSpan, msg.index);
          const isUnclearHighlight = highlightedSpan?.status === "unclear";

          return (
            <article
              key={msg.id}
              aria-label={msg.label}
              className="rounded-xl border border-warm-border bg-cream/55 p-4 transition-colors"
            >
              <header className="mb-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#96522F]">
                  <span>{msg.label}</span>
                </span>
                <time
                  dateTime={msg.timestamp}
                  className="text-xs text-charcoal-muted"
                >
                  {formatMessageTime(msg.timestamp)}
                </time>
              </header>

              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-charcoal">
                {split.hasMatch ? (
                  <>
                    {split.before}
                    <mark
                      ref={markRef}
                      className={`rounded px-1 py-0.5 font-medium text-charcoal ring-2 ring-bronze transition-all ${
                        isUnclearHighlight
                          ? "bg-unclear-bg"
                          : "bg-confirmed-bg"
                      }`}
                    >
                      {split.match}
                    </mark>
                    {split.after}
                  </>
                ) : (
                  msg.rawText
                )}
              </p>
            </article>
          );
        })}
      </div>

      {replyReconcileSlot && (
        <div className="border-t border-warm-border bg-sand/40 p-4 rounded-b-2xl">
          {replyReconcileSlot}
        </div>
      )}
    </aside>
  );
}
