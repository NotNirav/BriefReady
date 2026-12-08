"use client";

import {
  Check,
  Copy,
  Download,
  FileText,
  MessageSquare,
  Printer,
} from "lucide-react";
import { useState } from "react";
import {
  formatEmailQuestions,
  formatMarkdownBrief,
  formatPlainTextBrief,
} from "@/lib/exporters";
import type { BriefState } from "@/lib/schemas";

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

interface ExportToolbarProps {
  state: BriefState;
}

export function ExportToolbar({ state }: ExportToolbarProps) {
  const [copiedKey, setCopiedKey] = useState<"questions" | "markdown" | null>(
    null
  );

  const copyText = async (key: "questions" | "markdown", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  const slug = slugifyFilename(state.briefSummary.projectTitle);

  return (
    <div
      className="no-print flex flex-wrap items-center gap-2"
      role="toolbar"
      aria-label="Export brief and questions"
    >
      <button
        type="button"
        onClick={() => copyText("questions", formatEmailQuestions(state))}
        className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal transition hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
      >
        {copiedKey === "questions" ? (
          <Check className="h-3.5 w-3.5 text-confirmed-text" aria-hidden="true" />
        ) : (
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>
          {copiedKey === "questions" ? "Questions Copied" : "Copy Questions"}
        </span>
      </button>

      <button
        type="button"
        onClick={() => copyText("markdown", formatMarkdownBrief(state))}
        className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal transition hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
      >
        {copiedKey === "markdown" ? (
          <Check className="h-3.5 w-3.5 text-confirmed-text" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>
          {copiedKey === "markdown" ? "Markdown Copied" : "Copy Markdown"}
        </span>
      </button>

      <button
        type="button"
        onClick={() =>
          triggerDownload(
            formatMarkdownBrief(state),
            `${slug}.md`,
            "text/markdown;charset=utf-8"
          )
        }
        className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal transition hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>.md</span>
      </button>

      <button
        type="button"
        onClick={() =>
          triggerDownload(
            formatPlainTextBrief(state),
            `${slug}.txt`,
            "text/plain;charset=utf-8"
          )
        }
        className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal transition hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
      >
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        <span>.txt</span>
      </button>

      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-charcoal px-3 py-1.5 text-xs font-medium text-paper transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-bronze"
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Print / PDF</span>
      </button>

      <span className="sr-only" aria-live="polite">
        {copiedKey ? `Copied ${copiedKey} to clipboard.` : ""}
      </span>
    </div>
  );
}
