"use client";

import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  HelpCircle,
  MessageSquareQuote,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { TO_BE_CONFIRMED } from "@/lib/core/apiContracts";
import type {
  ProjectDomain,
  Provenance,
  RequirementCategory,
  RequirementStatus,
  RiskLevel,
} from "@/lib/core/schemas";

export const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  deliverables: "Deliverables",
  features: "Features",
  constraints: "Constraints",
  timeline: "Timeline",
  responsibilities: "Responsibilities",
  definition_of_done: "Definition of done",
};

export const DOMAIN_LABELS: Record<ProjectDomain, string> = {
  general: "General",
  web_dev: "Web Development",
  ui_ux: "UI/UX Design",
  content: "Content & Copywriting",
};

export function StatusBadge({ status }: { status: RequirementStatus }) {
  if (status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--status-confirmed-text)]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  }
  if (status === "unclear") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--status-unclear-text)]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unclear</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--status-missing-text)]">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </span>
  );
}

export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  if (provenance === "client_quoted") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--ink-secondary)]">
        <MessageSquareQuote
          className="h-3.5 w-3.5 shrink-0 text-[var(--status-confirmed-text)]"
          aria-hidden="true"
        />
        <span>Client-quoted</span>
      </span>
    );
  }
  if (provenance === "freelancer_clarified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-clarified-border)] bg-[var(--status-clarified-bg)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--status-clarified-text)]">
        <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Freelancer-clarified</span>
      </span>
    );
  }
  if (provenance === "freelancer_estimated") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-estimated-border)] bg-[var(--status-estimated-bg)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--status-estimated-text)]">
        <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Freelancer-estimated</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--status-missing-text)]">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{TO_BE_CONFIRMED}</span>
    </span>
  );
}

export function RiskBadge({ riskLevel }: { riskLevel: RiskLevel }) {
  if (riskLevel === "high") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--status-missing-text)]">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>High risk</span>
      </span>
    );
  }
  if (riskLevel === "medium") {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--status-unclear-text)]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Medium risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--status-confirmed-text)]">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Low risk</span>
    </span>
  );
}
