"use client";

import { AlertTriangle, Crosshair } from "lucide-react";
import { useMemo } from "react";
import { detectContradictions } from "@/lib/core/contradictions";
import type { ClientMessage, QuoteSpan } from "@/lib/core/schemas";

interface ContradictionsBannerProps {
  messages: ClientMessage[];
  onHighlightQuote: (span: QuoteSpan) => void;
}

export function ContradictionsBanner({
  messages,
  onHighlightQuote,
}: ContradictionsBannerProps) {
  const contradictions = useMemo(
    () => detectContradictions(messages),
    [messages]
  );

  if (contradictions.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Detected scope contradictions and tensions"
      className="no-print rounded-[20px] border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)]/80 p-4 sm:p-5 shadow-[var(--shadow-xs)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[var(--status-missing-text)]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-[15px] font-semibold tracking-[-0.015em]">
            {contradictions.length} Scope{" "}
            {contradictions.length === 1
              ? "Contradiction / Tension"
              : "Contradictions & Tensions"}{" "}
            Detected
          </h2>
        </div>
        <span className="rounded-full border border-[var(--status-missing-border)] bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--status-missing-text)]">
          Deterministic guard
        </span>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {contradictions.map((flag) => {
          const msgALabel =
            messages[flag.spanA.messageIndex]?.label ??
            `Message #${flag.spanA.messageIndex + 1}`;
          const msgBLabel =
            messages[flag.spanB.messageIndex]?.label ??
            `Message #${flag.spanB.messageIndex + 1}`;

          return (
            <div
              key={flag.id}
              className="rounded-[16px] border border-[var(--status-missing-border)] bg-white p-3.5 shadow-[var(--shadow-xs)]"
            >
              <p className="text-[13.5px] font-semibold text-[var(--ink-primary)]">
                {flag.title}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                {flag.summary}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onHighlightQuote(flag.spanA)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    {msgALabel}: &ldquo;{flag.spanA.quote}&rdquo;
                  </span>
                </button>
                <span
                  aria-hidden="true"
                  className="text-[11px] font-semibold uppercase text-[var(--ink-muted)]"
                >
                  vs
                </span>
                <button
                  type="button"
                  onClick={() => onHighlightQuote(flag.spanB)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    {msgBLabel}: &ldquo;{flag.spanB.quote}&rdquo;
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
