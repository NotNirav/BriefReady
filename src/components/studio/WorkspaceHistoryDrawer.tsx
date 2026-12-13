"use client";

import {
  Check,
  Clock,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DOMAIN_LABELS, RiskBadge } from "@/components/ui/StatusBadges";
import type { BriefState } from "@/lib/core/schemas";

interface WorkspaceHistoryDrawerProps {
  open: boolean;
  briefs: BriefState[];
  activeBriefId: string | null;
  onClose: () => void;
  onCreateNewBrief: () => void;
  onSelectBrief: (id: string) => void;
  onRenameBrief: (id: string, projectTitle: string, clientName?: string) => void;
  onDeleteBrief: (id: string) => void;
  onTriggerImport: () => void;
}

export function WorkspaceHistoryDrawer({
  open,
  briefs,
  activeBriefId,
  onClose,
  onCreateNewBrief,
  onSelectBrief,
  onRenameBrief,
  onDeleteBrief,
  onTriggerImport,
}: WorkspaceHistoryDrawerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftClient, setDraftClient] = useState("");

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (editingId) {
          setEditingId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose, editingId]);

  const filteredBriefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return briefs;
    return briefs.filter((brief) => {
      const haystack = [
        brief.briefSummary.projectTitle,
        brief.clientName ?? "",
        DOMAIN_LABELS[brief.domain],
        brief.messages[0]?.rawText ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [briefs, searchQuery]);

  if (!open) return null;

  const startEditing = (brief: BriefState) => {
    setEditingId(brief.id);
    setDraftTitle(brief.briefSummary.projectTitle);
    setDraftClient(brief.clientName ?? "");
  };

  const commitRename = (briefId: string) => {
    if (draftTitle.trim()) {
      onRenameBrief(briefId, draftTitle.trim(), draftClient.trim() || undefined);
    }
    setEditingId(null);
  };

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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[var(--border-subtle)] bg-white p-3">
            <button
              type="button"
              onClick={() => {
                onCreateNewBrief();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New brief</span>
            </button>

            <button
              type="button"
              onClick={onTriggerImport}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[12.5px] font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import .json</span>
            </button>
          </div>

          {briefs.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search briefs, clients, or message text..."
                aria-label="Search saved briefs"
                className="w-full rounded-full border border-[var(--border-subtle)] bg-white py-2 pl-8 pr-3.5 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          )}

          {briefs.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[var(--border-strong)] bg-white p-6 text-center text-[13.5px] text-[var(--ink-muted)]">
              No saved client briefs yet. Run an audit or import a{" "}
              <code>.briefready.json</code> file to start.
            </div>
          ) : filteredBriefs.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[var(--border-strong)] bg-white p-6 text-center text-[13.5px] text-[var(--ink-muted)]">
              No saved briefs match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredBriefs.map((brief) => {
              const isActive = brief.id === activeBriefId;
              const isEditing = editingId === brief.id;

              return (
                <div
                  key={brief.id}
                  className={`rounded-[18px] border p-4 transition-colors ${
                    isActive
                      ? "border-[var(--accent-primary)] bg-white shadow-[var(--shadow-xs)]"
                      : "border-[var(--border-subtle)] bg-white hover:border-[var(--border-strong)]"
                  }`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename(brief.id);
                      }}
                      className="space-y-2.5"
                    >
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                          Project title
                        </label>
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          autoFocus
                          maxLength={120}
                          className="mt-1 w-full rounded-[10px] border border-[var(--accent-primary)] bg-white px-2.5 py-1.5 text-[13.5px] font-semibold text-[var(--ink-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                          Client name (optional)
                        </label>
                        <input
                          type="text"
                          value={draftClient}
                          onChange={(e) => setDraftClient(e.target.value)}
                          placeholder="e.g. Acme Corp"
                          maxLength={120}
                          className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-muted)]"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-3 py-1 text-[12px] font-semibold text-white"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Save</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBrief(brief.id);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-display text-[14.5px] font-semibold text-[var(--ink-primary)]">
                            {brief.briefSummary.projectTitle}
                          </span>
                          {isActive && (
                            <span className="rounded-full bg-[var(--bg-obsidian)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                              Active
                            </span>
                          )}
                          {brief.signOff?.status === "approved" && (
                            <span className="rounded-full bg-[var(--status-confirmed-bg)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--status-confirmed-text)]">
                              Approved
                            </span>
                          )}
                          {brief.signOff?.status === "pending" && (
                            <span className="rounded-full bg-[var(--status-unclear-bg)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--status-unclear-text)]">
                              Pending sign-off
                            </span>
                          )}
                        </div>

                        {brief.clientName && (
                          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)]">
                            <User className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
                            <span>{brief.clientName}</span>
                          </p>
                        )}

                        {brief.messages[0]?.rawText && (
                          <p className="mt-1.5 line-clamp-1 text-[12.5px] text-[var(--ink-muted)]">
                            &ldquo;{brief.messages[0].rawText}&rdquo;
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-muted)] tabular-nums">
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

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => startEditing(brief)}
                          aria-label={`Rename saved brief ${brief.briefSummary.projectTitle}`}
                          title="Rename or set client"
                          className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBrief(brief.id)}
                          aria-label={`Delete saved brief ${brief.briefSummary.projectTitle}`}
                          title="Delete saved brief"
                          className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-missing-bg)] hover:text-[var(--status-missing-text)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
