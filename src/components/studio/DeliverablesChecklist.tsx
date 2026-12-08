"use client";

import {
  Check,
  CheckSquare,
  Edit3,
  Flame,
  Lock,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { ChecklistItem, RequirementCategory } from "@/lib/core/schemas";
import { CATEGORY_LABELS, ProvenanceBadge } from "@/components/ui/StatusBadges";

interface DeliverablesChecklistProps {
  checklist: ChecklistItem[];
  onToggleItem: (id: string) => void;
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<ChecklistItem, "title" | "category" | "blocked">>
  ) => void;
  onAddItem: (title: string, category: RequirementCategory) => void;
  onDeleteItem: (id: string) => void;
  onOpenGrillMode?: () => void;
}

export function DeliverablesChecklist({
  checklist,
  onToggleItem,
  onUpdateItem,
  onAddItem,
  onDeleteItem,
  onOpenGrillMode,
}: DeliverablesChecklistProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<RequirementCategory>("deliverables");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] =
    useState<RequirementCategory>("deliverables");

  const { readyItems, blockedItems, completedCount } = useMemo(() => {
    const ready = checklist.filter((item) => !item.blocked);
    const blocked = checklist.filter((item) => item.blocked);
    const completed = ready.filter((item) => item.completed).length;
    return {
      readyItems: ready,
      blockedItems: blocked,
      completedCount: completed,
    };
  }, [checklist]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddItem(newTitle, newCategory);
    setNewTitle("");
  };

  const startEdit = (item: ChecklistItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
  };

  const saveEdit = (id: string) => {
    if (editTitle.trim()) {
      onUpdateItem(id, { title: editTitle.trim(), category: editCategory });
    }
    setEditingId(null);
  };

  const renderChecklistRow = (item: ChecklistItem) => {
    const isEditing = editingId === item.id;

    return (
      <li key={item.id} className="py-3.5 first:pt-1 last:pb-1">
        {isEditing ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-[var(--bg-canvas)]/75 p-3">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              aria-label="Edit checklist task"
              onKeyDown={(e) => {
                if (e.key === "Enter") saveEdit(item.id);
                if (e.key === "Escape") setEditingId(null);
              }}
              className="flex-1 min-w-[200px] rounded-[10px] border border-[var(--accent-primary)] bg-white px-3 py-1.5 text-[14px] text-[var(--ink-primary)] focus:outline-none"
              autoFocus
            />
            <select
              value={editCategory}
              onChange={(e) =>
                setEditCategory(e.target.value as RequirementCategory)
              }
              aria-label="Task category"
              className="rounded-[10px] border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => saveEdit(item.id)}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[13px] font-semibold text-white"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] font-medium text-[var(--ink-muted)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggleItem(item.id)}
                disabled={item.blocked}
                aria-label={
                  item.blocked
                    ? `${item.title} is blocked pending client confirmation`
                    : item.completed
                      ? `Mark ${item.title} incomplete`
                      : `Mark ${item.title} complete`
                }
                className={`mt-0.5 shrink-0 rounded focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
                  item.blocked
                    ? "cursor-not-allowed text-[var(--status-missing-text)]/70"
                    : item.completed
                      ? "text-[var(--status-confirmed-text)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {item.blocked ? (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                ) : item.completed ? (
                  <CheckSquare className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Square className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <div className="space-y-1.5">
                <p
                  className={`text-[14px] font-medium ${
                    item.completed && !item.blocked
                      ? "line-through text-[var(--ink-muted)]"
                      : "text-[var(--ink-primary)]"
                  }`}
                >
                  {item.title}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-medium text-[var(--ink-muted)]">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <ProvenanceBadge provenance={item.provenance} />
                  {item.blocked && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-2 py-0.5 text-[12px] font-semibold text-[var(--status-missing-text)]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>Blocked</span>
                    </span>
                  )}
                </div>

                {item.blocked && item.blockedReason && (
                  <p className="text-[13px] text-[var(--ink-muted)]">
                    <strong className="font-semibold text-[var(--status-missing-text)]">
                      Blocker:
                    </strong>{" "}
                    {item.blockedReason}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {item.blocked && (
                <button
                  type="button"
                  onClick={() => onUpdateItem(item.id, { blocked: false })}
                  className="rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  Unblock
                </button>
              )}
              <button
                type="button"
                onClick={() => startEdit(item)}
                aria-label={`Edit ${item.title}`}
                className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteItem(item.id)}
                aria-label={`Delete ${item.title}`}
                className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-missing-bg)] hover:text-[var(--status-missing-text)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <section aria-label="Deliverables Checklist" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            Deliverables and execution checklist
          </h2>
          <p className="mt-0.5 text-[14px] text-[var(--ink-muted)] tabular-nums">
            {readyItems.length} ready to start ({completedCount} completed) ·{" "}
            {blockedItems.length} blocked pending confirmation
          </p>
        </div>

        {blockedItems.length > 0 && onOpenGrillMode && (
          <button
            type="button"
            onClick={onOpenGrillMode}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Flame className="h-3.5 w-3.5 text-[#ffe81a]" aria-hidden="true" />
            <span>Resolve blockers</span>
          </button>
        )}
      </div>

      {/* Add custom task */}
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-center gap-2.5 rounded-[16px] bg-[var(--bg-canvas)]/80 p-3"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a custom deliverable or kickoff task..."
          aria-label="New deliverable task title"
          className="flex-1 min-w-[200px] rounded-[12px] border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/75 focus:border-[var(--accent-primary)] focus:outline-none"
        />
        <select
          value={newCategory}
          onChange={(e) =>
            setNewCategory(e.target.value as RequirementCategory)
          }
          aria-label="New task category"
          className="rounded-[12px] border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13px] font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
        >
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add task</span>
        </button>
      </form>

      {/* Ready to Start */}
      <div className="space-y-2.5">
        <h3 className="font-display text-[15px] font-semibold text-[var(--status-confirmed-text)] tabular-nums">
          Ready to start ({readyItems.length})
        </h3>
        {readyItems.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/40 p-4 text-[13px] text-[var(--ink-muted)]">
            No unblocked tasks yet. Clarify open gaps or add a custom task above.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {readyItems.map(renderChecklistRow)}
          </ul>
        )}
      </div>

      {/* Blocked Pending Client Answer */}
      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-5">
        <h3 className="font-display text-[15px] font-semibold text-[var(--status-missing-text)] tabular-nums">
          Blocked pending client answer ({blockedItems.length})
        </h3>
        {blockedItems.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)]/50 p-4 text-[13px] font-medium text-[var(--status-confirmed-text)]">
            All blockers cleared. Every checklist item is ready to execute.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {blockedItems.map(renderChecklistRow)}
          </ul>
        )}
      </div>
    </section>
  );
}
