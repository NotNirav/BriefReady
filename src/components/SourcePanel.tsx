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
      className="flex flex-col rounded-[24px] border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-xs)] lg:sticky lg:top-22 lg:max-h-[calc(100vh-6.5rem)] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Client source thread
            </h2>
            <p className="text-[13px] text-[var(--ink-muted)] tabular-nums">
              Read-only record · {messages.length}{" "}
              {messages.length === 1 ? "message" : "messages"}
            </p>
          </div>
        </div>

        <span
          title="Original client words are locked and never altered"
          className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-canvas)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-secondary)]"
        >
          <Lock className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>Locked</span>
        </span>
      </div>

      {highlightedSpan && (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--accent-soft)]/70 px-5 py-2.5 text-[13px] text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span className="truncate">
              Highlighting quote in{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">
                {messages[highlightedSpan.messageIndex]?.label ??
                  `Message #${highlightedSpan.messageIndex}`}
              </strong>
            </span>
          </span>
          {onClearHighlight && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold text-[var(--accent-primary)] transition-colors hover:bg-white"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto px-5">
        {messages.map((msg) => {
          const split = splitTextAtSpan(msg.rawText, highlightedSpan, msg.index);
          const isUnclearHighlight = highlightedSpan?.status === "unclear";

          return (
            <article key={msg.id} aria-label={msg.label} className="py-4">
              <header className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[var(--accent-primary)]">
                  {msg.label}
                </span>
                <time
                  dateTime={msg.timestamp}
                  className="text-[12px] text-[var(--ink-muted)] tabular-nums"
                >
                  {formatMessageTime(msg.timestamp)}
                </time>
              </header>

              <p className="whitespace-pre-wrap break-words rounded-[14px] bg-[var(--bg-canvas)]/70 p-3.5 text-[14px] leading-relaxed text-[var(--ink-primary)]">
                {split.hasMatch ? (
                  <>
                    {split.before}
                    <mark
                      ref={markRef}
                      className={`rounded px-1 py-0.5 font-semibold text-[var(--ink-primary)] ring-2 transition-colors ${
                        isUnclearHighlight
                          ? "bg-[#fef3c7] ring-[#f59e0b]"
                          : "bg-[#d1fae5] ring-[#10b981]"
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
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
          {replyReconcileSlot}
        </div>
      )}
    </aside>
  );
}
