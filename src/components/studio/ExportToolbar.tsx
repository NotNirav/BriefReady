"use client";

import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileText,
  Layers,
  Link2,
  MessageSquare,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  formatEmailQuestions,
  formatMarkdownBrief,
  formatPlainTextBrief,
} from "@/lib/utils/exporters";
import type { BriefState } from "@/lib/core/schemas";
import { encodeSnapshotHash, serializeBriefJson } from "@/lib/utils/snapshot";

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
  onOpenSignOffModal?: () => void;
  onOpenIntegrationsModal?: () => void;
  omitModalShortcuts?: boolean;
}

export function ExportToolbar({
  state,
  onOpenSignOffModal,
  onOpenIntegrationsModal,
  omitModalShortcuts = false,
}: ExportToolbarProps) {
  const [copiedKey, setCopiedKey] = useState<
    "questions" | "markdown" | "snapshot" | null
  >(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  const copyText = async (
    key: "questions" | "markdown" | "snapshot",
    text: string
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setShareError(null);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setShareError("Clipboard access was blocked by the browser.");
    }
  };

  const handleCopyShareLink = async () => {
    try {
      const hash = encodeSnapshotHash(state);
      const url = `${window.location.origin}/dashboard${hash}`;
      await copyText("snapshot", url);
      setMenuOpen(false);
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : "Could not build snapshot link."
      );
      setMenuOpen(false);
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
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[border-color,background-color] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
      >
        {copiedKey === "questions" ? (
          <Check
            className="h-3.5 w-3.5 text-[var(--status-confirmed-text)]"
            aria-hidden="true"
          />
        ) : (
          <MessageSquare className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
        )}
        <span>
          {copiedKey === "questions" ? "Questions copied" : "Copy questions"}
        </span>
      </button>

      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[border-color,background-color] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <Download className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>
            {copiedKey === "markdown"
              ? "Markdown copied"
              : copiedKey === "snapshot"
                ? "Review link copied"
                : "Export brief"}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-60 rounded-[18px] border border-[var(--border-subtle)] bg-white p-1.5 shadow-[var(--shadow-md)] z-30"
          >
            {!omitModalShortcuts && onOpenSignOffModal && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSignOffModal();
                }}
                className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold text-[var(--accent-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Interactive sign-off link</span>
              </button>
            )}

            {!omitModalShortcuts && onOpenIntegrationsModal && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenIntegrationsModal();
                }}
                className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
              >
                <Layers className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
                <span>Sync to Notion / Linear / Slack</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopyShareLink()}
              className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
            >
              <Link2 className="h-4 w-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
              <span>Copy read-only snapshot</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                triggerDownload(
                  serializeBriefJson(state),
                  `${slug}.briefready.json`,
                  "application/json;charset=utf-8"
                );
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
            >
              <FileJson className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>Download .briefready.json</span>
            </button>

            <div className="my-1 border-t border-[var(--border-subtle)]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                void copyText("markdown", formatMarkdownBrief(state));
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
            >
              <Copy className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>Copy Markdown</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                triggerDownload(
                  formatMarkdownBrief(state),
                  `${slug}.md`,
                  "text/markdown;charset=utf-8"
                );
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
            >
              <Download className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>Download .md file</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                triggerDownload(
                  formatPlainTextBrief(state),
                  `${slug}.txt`,
                  "text/plain;charset=utf-8"
                );
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
            >
              <FileText className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>Download .txt file</span>
            </button>

            <div className="my-1 border-t border-[var(--border-subtle)]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                window.print();
              }}
              className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--bg-canvas)]"
            >
              <Printer className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
              <span>Print or save PDF</span>
            </button>
          </div>
        )}
      </div>

      {shareError && (
        <span className="text-[12px] font-medium text-[var(--status-missing-text)]">
          {shareError}
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {copiedKey ? `Copied ${copiedKey} to clipboard.` : ""}
      </span>
    </div>
  );
}
