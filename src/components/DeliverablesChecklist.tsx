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
import type { ChecklistItem, RequirementCategory } from "@/lib/schemas";
import { CATEGORY_LABELS, ProvenanceBadge } from "./StatusBadges";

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
      <li
        key={item.id}
        className={`rounded-xl border p-3.5 transition-colors ${
          item.blocked
            ? "border-missing-border/80 bg-missing-bg/20"
            : item.completed
              ? "border-confirmed-border/70 bg-confirmed-bg/25"
              : "border-warm-border bg-paper"
        }`}
      >
        {isEditing ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              aria-label="Edit checklist task"
              onKeyDown={(e) => {
                if (e.key === "Enter") saveEdit(item.id);
                if (e.key === "Escape") setEditingId(null);
              }}
              className="flex-1 min-w-[200px] rounded-lg border border-bronze bg-paper px-3 py-1.5 text-sm text-charcoal focus:outline-none"
              autoFocus
            />
            <select
              value={editCategory}
              onChange={(e) =>
                setEditCategory(e.target.value as RequirementCategory)
              }
              aria-label="Task category"
              className="rounded-lg border border-warm-border bg-paper px-2.5 py-1.5 text-xs text-charcoal focus:border-bronze focus:outline-none"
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
              className="inline-flex items-center gap-1 rounded-lg bg-charcoal px-2.5 py-1.5 text-xs font-medium text-paper"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-2.5 py-1.5 text-xs font-medium text-charcoal-muted"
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
                className={`mt-0.5 shrink-0 rounded focus-visible:outline-2 focus-visible:outline-bronze ${
                  item.blocked
                    ? "cursor-not-allowed text-missing-text/70"
                    : item.completed
                      ? "text-confirmed-text"
                      : "text-charcoal-muted hover:text-charcoal"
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

              <div className="space-y-1">
                <p
                  className={`text-sm font-medium ${
                    item.completed && !item.blocked
                      ? "line-through text-charcoal-muted"
                      : "text-charcoal"
                  }`}
                >
                  {item.title}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-sand px-2 py-0.5 text-[11px] font-medium text-charcoal-muted">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <ProvenanceBadge provenance={item.provenance} />
                  {item.blocked && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-missing-border bg-missing-bg px-2 py-0.5 text-[11px] font-semibold text-missing-text">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>Blocked</span>
                    </span>
                  )}
                </div>

                {item.blocked && item.blockedReason && (
                  <p className="text-xs text-charcoal-muted">
                    <strong className="font-medium text-missing-text">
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
                  className="rounded-lg border border-warm-border bg-paper px-2 py-1 text-[11px] font-medium text-charcoal-muted hover:border-bronze hover:text-[#96522F] focus-visible:outline-2 focus-visible:outline-bronze"
                >
                  Unblock
                </button>
              )}
              <button
                type="button"
                onClick={() => startEdit(item)}
                aria-label={`Edit ${item.title}`}
                className="rounded-lg p-1.5 text-charcoal-muted hover:bg-sand/70 hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteItem(item.id)}
                aria-label={`Delete ${item.title}`}
                className="rounded-lg p-1.5 text-charcoal-muted hover:bg-missing-bg hover:text-missing-text focus-visible:outline-2 focus-visible:outline-bronze"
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
    <section aria-label="Deliverables Checklist" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warm-border bg-sand/45 p-4">
        <div>
          <h3 className="text-base font-semibold text-charcoal">
            Deliverables &amp; Execution Checklist
          </h3>
          <p className="text-xs text-charcoal-muted">
            {readyItems.length} ready to start ({completedCount} completed) •{" "}
            {blockedItems.length} blocked pending client confirmation
          </p>
        </div>

        {blockedItems.length > 0 && onOpenGrillMode && (
          <button
            type="button"
            onClick={onOpenGrillMode}
            className="inline-flex items-center gap-1.5 rounded-xl border border-bronze/40 bg-paper px-3 py-1.5 text-xs font-semibold text-[#96522F] hover:bg-cream focus-visible:outline-2 focus-visible:outline-bronze"
          >
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Resolve Blockers</span>
          </button>
        )}
      </div>

      {/* Add custom task */}
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-warm-border bg-cream/60 p-3"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a custom deliverable or kickoff task..."
          aria-label="New deliverable task title"
          className="flex-1 min-w-[200px] rounded-lg border border-warm-border bg-paper px-3 py-2 text-sm text-charcoal placeholder:text-charcoal-muted/70 focus:border-bronze focus:outline-none"
        />
        <select
          value={newCategory}
          onChange={(e) =>
            setNewCategory(e.target.value as RequirementCategory)
          }
          aria-label="New task category"
          className="rounded-lg border border-warm-border bg-paper px-3 py-2 text-xs font-medium text-charcoal focus:border-bronze focus:outline-none"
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
          className="inline-flex items-center gap-1.5 rounded-lg bg-charcoal px-3.5 py-2 text-xs font-semibold text-paper transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Task</span>
        </button>
      </form>

      {/* Ready to Start */}
      <div className="space-y-2.5">
        <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-confirmed-text">
          <span>Ready to Start ({readyItems.length})</span>
        </h4>
        {readyItems.length === 0 ? (
          <p className="rounded-xl border border-dashed border-warm-border bg-cream/30 p-4 text-xs text-charcoal-muted">
            No unblocked tasks yet. Clarify open gaps or add a custom task above.
          </p>
        ) : (
          <ul className="space-y-2.5">{readyItems.map(renderChecklistRow)}</ul>
        )}
      </div>

      {/* Blocked Pending Client Answer */}
      <div className="space-y-2.5">
        <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-missing-text">
          <span>Blocked Pending Client Answer ({blockedItems.length})</span>
        </h4>
        {blockedItems.length === 0 ? (
          <p className="rounded-xl border border-dashed border-confirmed-border bg-confirmed-bg/20 p-4 text-xs text-confirmed-text">
            All blockers cleared! Every checklist item is ready to execute.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {blockedItems.map(renderChecklistRow)}
          </ul>
        )}
      </div>
    </section>
  );
}
