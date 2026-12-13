import { AudioLines, FileText, ScanText } from "lucide-react";
import type { QuoteSpan, MediaMetadata } from "@/lib/core/schemas";

function time(seconds: number) {
  const whole = Math.floor(seconds);
  return [Math.floor(whole / 60), whole % 60].map(n => String(n).padStart(2, "0")).join(":");
}

export function MediaSourceViewer({ anchor }: { anchor?: QuoteSpan["mediaAnchor"] }) {
  if (!anchor) return null;
  const Icon = anchor.pageNumber ? FileText : anchor.excerpt ? ScanText : AudioLines;
  const label = anchor.pageNumber ? `PDF Page ${anchor.pageNumber}` :
    anchor.excerpt ? "Screenshot OCR" :
    `Voice Note ${time(anchor.audioStartSec!)}–${time(anchor.audioEndSec!)}`;
  return (
    <span title={anchor.excerpt} className="mr-1 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2 py-0.5 align-middle text-xs font-semibold not-italic text-[var(--accent-primary)] tabular-nums">
      <Icon aria-hidden="true" size={13} />{label}
    </span>
  );
}

export function MediaNotes({ media }: { media: MediaMetadata }) {
  return (
    <>
      {media.warnings?.map((warning, i) => (
        <p key={i} className="mt-1 text-xs text-[var(--status-unclear-text)]">{warning}</p>
      ))}
      {!!media.visualObservations?.length && (
        <details className="mt-1 text-xs text-[var(--ink-secondary)]">
          <summary className="cursor-pointer font-medium">Visual observations · excluded from quotes</summary>
          <ul className="mt-1 list-inside list-disc">
            {media.visualObservations.map((note, i) => <li key={i}>{note}</li>)}
          </ul>
        </details>
      )}
    </>
  );
}
