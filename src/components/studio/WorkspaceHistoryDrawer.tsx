"use client";

import { Clock, FolderOpen, Trash2, Upload, X } from "lucide-react";
import { useEffect } from "react";
import { DOMAIN_LABELS, RiskBadge } from "@/components/ui/StatusBadges";
import type { BriefState } from "@/lib/core/schemas";

interface WorkspaceHistoryDrawerProps {
  open: boolean;
  briefs: BriefState[];
  activeBriefId: string | null;
  onClose: () => void;
  onSelectBrief: (id: string) => void;
  onDeleteBrief: (id: string) => void;
  onTriggerImport: () => void;
}

export function WorkspaceHistoryDrawer({
  open,
  briefs,
  activeBriefId,
  onClose,
  onSelectBrief,
  onDeleteBrief,
  onTriggerImport,
}: WorkspaceHistoryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Local workspace briefs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-[var(--shadow-md)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderOpen
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              Saved local briefs ({briefs.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved briefs drawer"
            className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-[12.5px] text-[var(--ink-muted)]">
            <span>Stored strictly in your browser&apos;s localStorage.</span>
            <button
              type="button"
              onClick={onTriggerImport}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent-primary)] transition-colors hover:border-[var(--accent-primary)]"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              <span>Import .json</span>
            </button>
          </div>

          {briefs.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[var(--border-strong)] bg-white p-6 text-center text-[13.5px] text-[var(--ink-muted)]">
              No saved client briefs yet. Run an audit or import a{" "}
              <code>.briefready.json</code> file to start.
            </div>
          ) : (
            briefs.map((brief) => {
              const isActive = brief.id === activeBriefId;
              return (
                <div
                  key={brief.id}
                  className={`rounded-[18px] border p-4 transition-colors ${
                    isActive
                      ? "border-[var(--accent-primary)] bg-white shadow-[var(--shadow-xs)]"
                      : "border-[var(--border-subtle)] bg-white hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBrief(brief.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-display text-[14.5px] font-semibold text-[var(--ink-primary)]">
                          {brief.briefSummary.projectTitle}
                        </span>
                        {isActive && (
                          <span className="rounded-full bg-[var(--bg-obsidian)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                            Active
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-muted)] tabular-nums">
                        <span>{DOMAIN_LABELS[brief.domain]}</span>
                        <span>·</span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {brief.readinessScore.percentage}% ready
                        </span>
                        <span>·</span>
                        <RiskBadge riskLevel={brief.readinessScore.riskTier} />
                      </div>

                      <p className="mt-1.5 flex items-center gap-1 text-[11.5px] text-[var(--ink-muted)]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>
                          Updated{" "}
                          {new Date(brief.updatedAt).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteBrief(brief.id)}
                      aria-label={`Delete saved brief ${brief.briefSummary.projectTitle}`}
                      className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-missing-bg)] hover:text-[var(--status-missing-text)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
