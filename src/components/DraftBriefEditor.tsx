"use client";

import { Check, Edit3, FileText, X } from "lucide-react";
import { useMemo, useState } from "react";
import { TO_BE_CONFIRMED } from "@/lib/apiContracts";
import type {
  AuditItem,
  BriefSummary,
  Provenance,
  RequirementCategory,
} from "@/lib/schemas";
import { ProvenanceBadge } from "./StatusBadges";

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
    label: "Features & Functionality",
    helper: "Verified functional behaviors, integrations, and user flows.",
  },
  {
    key: "constraints",
    category: "constraints",
    label: "Constraints & Standards",
    helper: "Tech stack, platform, budget, accessibility, or brand boundaries.",
  },
  {
    key: "timeline",
    category: "timeline",
    label: "Timeline & Milestones",
    helper: "Concrete target launch dates and review checkpoints.",
  },
  {
    key: "responsibilities",
    category: "responsibilities",
    label: "Client vs. Freelancer Responsibilities",
    helper: "Who supplies copy, photography, credentials, and domain access.",
  },
  {
    key: "definitionOfDone",
    category: "definition_of_done",
    label: "Definition of Done",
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
    <section aria-label="Fact-Verified Draft Brief Editor" className="space-y-4">
      <div className="rounded-xl border border-warm-border bg-sand/45 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-warm-border bg-paper text-bronze">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#96522F]">
                Fact-Only Draft Brief
              </p>
              {editingField === "projectTitle" ? (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    aria-label="Project Title"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit("projectTitle");
                      if (e.key === "Escape") setEditingField(null);
                    }}
                    className="rounded-lg border border-bronze bg-paper px-3 py-1.5 text-base font-semibold text-charcoal focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => saveEdit("projectTitle")}
                    className="inline-flex items-center gap-1 rounded-lg bg-charcoal px-2.5 py-1.5 text-xs font-medium text-paper"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-2.5 py-1.5 text-xs font-medium text-charcoal-muted"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                </div>
              ) : (
                <div className="mt-0.5 flex items-center gap-2">
                  <h3 className="text-lg font-semibold text-charcoal">
                    {briefSummary.projectTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      startEdit("projectTitle", briefSummary.projectTitle)
                    }
                    aria-label="Edit project title"
                    className="rounded p-1 text-charcoal-muted hover:bg-paper hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-charcoal-muted">
          Missing specifications stay explicitly marked{" "}
          <span className="font-semibold text-missing-text">
            {TO_BE_CONFIRMED}
          </span>{" "}
          instead of being guessed. Click any section to edit.
        </p>
      </div>

      <div className="grid gap-3">
        {BRIEF_SECTIONS.map((sec) => {
          const value = briefSummary[sec.key];
          const isEditing = editingField === sec.key;
          const isUnconfirmed =
            value.trim().toLowerCase() === TO_BE_CONFIRMED.toLowerCase();
          const provenance =
            sectionProvenances.get(sec.key) ?? "to_be_confirmed";

          return (
            <div
              key={sec.key}
              className={`rounded-xl border p-4 transition-colors ${
                isUnconfirmed
                  ? "border-missing-border/80 bg-missing-bg/20"
                  : "border-warm-border bg-paper"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-charcoal">
                    {sec.label}
                  </h4>
                  <p className="text-xs text-charcoal-muted">{sec.helper}</p>
                </div>

                <div className="flex items-center gap-2">
                  <ProvenanceBadge provenance={provenance} />
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(sec.key, value)}
                      aria-label={`Edit ${sec.label}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-2.5 py-1 text-xs font-medium text-charcoal-muted hover:bg-sand/60 hover:text-charcoal focus-visible:outline-2 focus-visible:outline-bronze"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    rows={3}
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    aria-label={sec.label}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setEditingField(null);
                    }}
                    className="w-full rounded-lg border border-bronze bg-paper px-3 py-2 text-sm text-charcoal focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingField(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal-muted hover:text-charcoal"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(sec.key)}
                      className="inline-flex items-center gap-1 rounded-lg bg-charcoal px-3 py-1.5 text-xs font-medium text-paper hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Section</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startEdit(sec.key, value)}
                  className="mt-2.5 w-full rounded-lg border border-transparent p-1.5 text-left transition hover:border-warm-border hover:bg-cream/60 focus-visible:outline-2 focus-visible:outline-bronze"
                >
                  {isUnconfirmed ? (
                    <span className="inline-flex items-center rounded-md border border-missing-border bg-missing-bg px-2.5 py-1 text-xs font-semibold text-missing-text">
                      {TO_BE_CONFIRMED} — click to clarify or wait for client reply
                    </span>
                  ) : (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-charcoal">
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
