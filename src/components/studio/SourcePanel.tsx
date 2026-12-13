"use client";

import { Lock, MessageSquareText, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import type { HighlightedSpan } from "@/hooks/useBriefState";
import { mediaLocation } from "@/lib/core/verifier";
import { MediaNotes, MediaSourceViewer } from "./MediaSourceViewer";
import type {
  AuditItem,
  ClientMessage,
  QuoteSpan,
  RequirementStatus,
} from "@/lib/core/schemas";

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
  auditItems?: AuditItem[];
  highlightedSpan: HighlightedSpan | null;
  onHighlightQuote?: (
    span: QuoteSpan | null,
    itemId?: string,
    status?: RequirementStatus
  ) => void;
  onClearHighlight?: () => void;
  replyReconcileSlot?: React.ReactNode;
}

interface XraySegment {
  start: number;
  end: number;
  itemId: string;
  status: RequirementStatus;
  span: QuoteSpan;
}

function buildNonOverlappingSegments(
  rawText: string,
  messageIndex: number,
  auditItems: AuditItem[]
): XraySegment[] {
  const candidates: XraySegment[] = [];
  for (const item of auditItems) {
    if (item.dismissed || !item.quoteSpan) continue;
    const sp = item.quoteSpan;
    if (
      sp.messageIndex !== messageIndex ||
      sp.start < 0 ||
      sp.end <= sp.start ||
      sp.end > rawText.length
    ) {
      continue;
    }
    candidates.push({
      start: sp.start,
      end: sp.end,
      itemId: item.id,
      status: item.status,
      span: sp,
    });
  }

  // Prefer shorter specific traps first when overlapping, then earlier start
  candidates.sort((a, b) => a.start - b.start || a.end - a.start - (b.end - b.start));

  const accepted: XraySegment[] = [];
  let cursor = 0;
  for (const seg of candidates) {
    if (seg.start < cursor) continue;
    accepted.push(seg);
    cursor = seg.end;
  }
  return accepted;
}

export function SourcePanel({
  messages,
  auditItems = [],
  highlightedSpan,
  onHighlightQuote,
  onClearHighlight,
  replyReconcileSlot,
}: SourcePanelProps) {
  const markRef = useRef<HTMLElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mark = markRef.current;
    const container = scrollContainerRef.current;
    if (!highlightedSpan || !mark || !container) return;

    // Scroll ONLY inside the source pane container — never hijack window scroll
    const containerRect = container.getBoundingClientRect();
    const markRect = mark.getBoundingClientRect();
    const relativeTop =
      markRect.top - containerRect.top + container.scrollTop;
    const targetScrollTop = Math.max(
      0,
      relativeTop - container.clientHeight / 2 + markRect.height / 2
    );

    container.scrollTo({
      top: targetScrollTop,
      behavior: "smooth",
    });
  }, [highlightedSpan]);

  return (
    <aside
      aria-label="Locked Client Source Messages"
      className="flex flex-col rounded-[24px] border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-xs)] lg:sticky lg:top-22 lg:max-h-[calc(100vh-6.5rem)] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--bg-obsidian)] text-white">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Client source X-ray
            </h2>
            <p className="text-[12px] text-[var(--ink-muted)] tabular-nums">
              Read-only · {messages.length}{" "}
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

      {/* Forensic Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-5 py-2 text-[12px] text-[var(--ink-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#fde047] border border-[#eab308]" />
            <span>Vague trap</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#bbf7d0] border border-[#16a34a]" />
            <span>Verified quote</span>
          </span>
        </div>

        {highlightedSpan && onClearHighlight && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Clear focus</span>
          </button>
        )}
      </div>

      <div
        ref={scrollContainerRef}
        className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto px-5"
      >
        {messages.map((msg) => {
          const split = splitTextAtSpan(msg.rawText, highlightedSpan, msg.index);
          const isUnclearHighlight = highlightedSpan?.status === "unclear";
          const xraySegments = !split.hasMatch
            ? buildNonOverlappingSegments(msg.rawText, msg.index, auditItems)
            : [];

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
              {msg.mediaMetadata && (
                <div className="mb-2 text-xs text-[var(--ink-secondary)] [overflow-wrap:anywhere]">
                  {msg.mediaMetadata.fileName}
                  <MediaNotes media={msg.mediaMetadata} />
                </div>
              )}

              <p className="whitespace-pre-wrap break-words rounded-[16px] bg-[var(--bg-canvas)]/75 p-4 text-[14px] leading-relaxed text-[var(--ink-primary)]">
                {split.hasMatch ? (
                  <>
                    {split.before}
                    <mark
                      ref={markRef}
                      className={`rounded px-1 py-0.5 font-semibold text-[var(--ink-primary)] ring-2 transition-colors ${
                        isUnclearHighlight
                          ? "bg-[#fef08a] ring-[#eab308]"
                          : "bg-[#bbf7d0] ring-[#16a34a]"
                      }`}
                    >
                      <MediaSourceViewer anchor={highlightedSpan ? mediaLocation(msg, highlightedSpan) : undefined} />
                      {split.match}
                    </mark>
                    {split.after}
                  </>
                ) : xraySegments.length > 0 ? (
                  (() => {
                    const parts: React.ReactNode[] = [];
                    let cursor = 0;
                    for (const seg of xraySegments) {
                      if (seg.start > cursor) {
                        parts.push(msg.rawText.slice(cursor, seg.start));
                      }
                      const segTone =
                        seg.status === "confirmed"
                          ? "bg-[#dcfce7] text-[#14532d] hover:bg-[#bbf7d0]"
                          : "bg-[#fef08a]/85 text-[#713f12] hover:bg-[#fde047]";
                      parts.push(
                        <button
                          key={`${seg.itemId}-${seg.start}`}
                          type="button"
                          onClick={() =>
                            onHighlightQuote?.(seg.span, seg.itemId, seg.status)
                          }
                          className={`inline rounded px-1 py-0.5 font-medium transition-colors ${segTone}`}
                        >
                          <MediaSourceViewer anchor={seg.span.mediaAnchor} />
                          {msg.rawText.slice(seg.start, seg.end)}
                        </button>
                      );
                      cursor = seg.end;
                    }
                    if (cursor < msg.rawText.length) {
                      parts.push(msg.rawText.slice(cursor));
                    }
                    return parts;
                  })()
                ) : (
                  msg.rawText
                )}
              </p>
            </article>
          );
        })}
      </div>

      {replyReconcileSlot && (
        <div className="max-h-[50vh] overflow-y-auto border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
          {replyReconcileSlot}
        </div>
      )}
    </aside>
  );
}
