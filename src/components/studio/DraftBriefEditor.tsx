"use client";

import { Check, Edit3, X } from "lucide-react";
import { useMemo, useState } from "react";
import { TO_BE_CONFIRMED } from "@/lib/core/apiContracts";
import type {
  AuditItem,
  BriefSummary,
  Provenance,
  RequirementCategory,
} from "@/lib/core/schemas";
import { ProvenanceBadge } from "@/components/ui/StatusBadges";

interface SectionConfig {
  key: Exclude<keyof BriefSummary, "projectTitle">;
  category: RequirementCategory;
  label: string;
  helper: string;
}

const BRIEF_SECTIONS: SectionConfig[] = [
  {
    key: "deliverables",
    category: "deliverables",
    label: "Deliverables",
    helper: "Tangible outputs, pages, screens, or copy decks included in scope.",
  },
  {
    key: "features",
    category: "features",
    label: "Features & functionality",
    helper: "Verified functional behaviors, integrations, and user flows.",
  },
  {
    key: "constraints",
    category: "constraints",
    label: "Constraints & standards",
    helper: "Tech stack, platform, budget, accessibility, or brand boundaries.",
  },
  {
    key: "timeline",
    category: "timeline",
    label: "Timeline & milestones",
    helper: "Concrete target launch dates and review checkpoints.",
  },
  {
    key: "responsibilities",
    category: "responsibilities",
    label: "Client vs. freelancer responsibilities",
    helper: "Who supplies copy, photography, credentials, and domain access.",
  },
  {
    key: "definitionOfDone",
    category: "definition_of_done",
    label: "Definition of done",
    helper: "Final approval stakeholder, QA checks, and revision rounds.",
  },
];

function deriveSectionProvenance(
  value: string,
  items: AuditItem[],
  category: RequirementCategory
): Provenance {
  const isUnconfirmed =
    value.trim().toLowerCase() === TO_BE_CONFIRMED.toLowerCase();
  if (isUnconfirmed) {
    return "to_be_confirmed";
  }

  const confirmedInCat = items.filter(
    (item) =>
      !item.dismissed &&
      item.category === category &&
      item.status === "confirmed"
  );

  if (confirmedInCat.some((item) => item.provenance === "freelancer_clarified")) {
    return "freelancer_clarified";
  }
  if (confirmedInCat.some((item) => item.provenance === "client_quoted")) {
    return "client_quoted";
  }
  return "freelancer_clarified";
}

interface DraftBriefEditorProps {
  briefSummary: BriefSummary;
  auditItems: AuditItem[];
  onUpdateSection: (section: keyof BriefSummary, value: string) => void;
}

export function DraftBriefEditor({
  briefSummary,
  auditItems,
  onUpdateSection,
}: DraftBriefEditorProps) {
  const [editingField, setEditingField] = useState<keyof BriefSummary | null>(
    null
  );
  const [draftValue, setDraftValue] = useState("");

  const sectionProvenances = useMemo(() => {
    const map = new Map<keyof BriefSummary, Provenance>();
    for (const sec of BRIEF_SECTIONS) {
      map.set(
        sec.key,
        deriveSectionProvenance(
          briefSummary[sec.key],
          auditItems,
          sec.category
        )
      );
    }
    return map;
  }, [briefSummary, auditItems]);

  const startEdit = (field: keyof BriefSummary, currentValue: string) => {
    setEditingField(field);
    setDraftValue(currentValue);
  };

  const saveEdit = (field: keyof BriefSummary) => {
    onUpdateSection(field, draftValue);
    setEditingField(null);
  };

  return (
    <section
      aria-label="Fact-Verified Draft Brief Editor"
      className="space-y-5"
    >
      <div className="border-b border-[var(--border-subtle)] pb-4">
        {editingField === "projectTitle" ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={draftValue}
              onChange={(e) => setDraftValue(e.target.value)}
              aria-label="Project Title"
              onKeyDown={(e) => {
                if (e.key === "Enter") saveEdit("projectTitle");
                if (e.key === "Escape") setEditingField(null);
              }}
              className="rounded-[12px] border border-[var(--accent-primary)] bg-white px-3.5 py-1.5 font-display text-[19px] font-semibold text-[var(--ink-primary)] focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={() => saveEdit("projectTitle")}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[13px] font-semibold text-white"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingField(null)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-muted)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              {briefSummary.projectTitle}
            </h2>
            <button
              type="button"
              onClick={() =>
                startEdit("projectTitle", briefSummary.projectTitle)
              }
              aria-label="Edit project title"
              className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
          Missing specifications stay explicitly marked{" "}
          <strong className="font-semibold text-[var(--status-missing-text)]">
            {TO_BE_CONFIRMED}
          </strong>{" "}
          instead of being invented. Click any section to edit inline.
        </p>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {BRIEF_SECTIONS.map((sec) => {
          const value = briefSummary[sec.key];
          const isEditing = editingField === sec.key;
          const isUnconfirmed =
            value.trim().toLowerCase() === TO_BE_CONFIRMED.toLowerCase();
          const provenance =
            sectionProvenances.get(sec.key) ?? "to_be_confirmed";

          return (
            <div key={sec.key} className="py-5 first:pt-1 last:pb-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
                    {sec.label}
                  </h3>
                  <p className="text-[13px] text-[var(--ink-muted)]">
                    {sec.helper}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <ProvenanceBadge provenance={provenance} />
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(sec.key, value)}
                      aria-label={`Edit ${sec.label}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2.5">
                  <textarea
                    rows={3}
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    aria-label={sec.label}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setEditingField(null);
                    }}
                    className="w-full rounded-[14px] border border-[var(--accent-primary)] bg-white px-3.5 py-2.5 text-[14px] leading-relaxed text-[var(--ink-primary)] focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingField(null)}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(sec.key)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-4 py-1.5 text-[13px] font-semibold text-white hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save section</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startEdit(sec.key, value)}
                  className="mt-2.5 w-full rounded-[14px] px-3.5 py-2.5 text-left transition-colors duration-150 bg-[var(--bg-canvas)]/55 hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  {isUnconfirmed ? (
                    <span className="text-[13px] font-semibold text-[var(--status-missing-text)]">
                      {TO_BE_CONFIRMED}. Click to clarify or wait for client
                      reply.
                    </span>
                  ) : (
                    <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--ink-primary)]">
                      {value}
                    </p>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
