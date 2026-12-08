"use client";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MessageSquareQuote,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { TO_BE_CONFIRMED } from "@/lib/apiContracts";
import type {
  ProjectDomain,
  Provenance,
  RequirementCategory,
  RequirementStatus,
  RiskLevel,
} from "@/lib/schemas";

export const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  deliverables: "Deliverables",
  features: "Features",
  constraints: "Constraints",
  timeline: "Timeline",
  responsibilities: "Responsibilities",
  definition_of_done: "Definition of Done",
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
      <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-xs font-medium text-confirmed-text">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  }
  if (status === "unclear") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-unclear-border bg-unclear-bg px-2.5 py-0.5 text-xs font-medium text-unclear-text">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unclear</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-missing-border bg-missing-bg px-2.5 py-0.5 text-xs font-medium text-missing-text">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </span>
  );
}

export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  if (provenance === "client_quoted") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-xs font-medium text-confirmed-text">
        <MessageSquareQuote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Client-Quoted</span>
      </span>
    );
  }
  if (provenance === "freelancer_clarified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-clarified-border bg-clarified-bg px-2.5 py-0.5 text-xs font-medium text-clarified-text">
        <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Freelancer-Clarified</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-missing-border bg-missing-bg px-2.5 py-0.5 text-xs font-medium text-missing-text">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{TO_BE_CONFIRMED}</span>
    </span>
  );
}

export function RiskBadge({ riskLevel }: { riskLevel: RiskLevel }) {
  if (riskLevel === "high") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-missing-border bg-missing-bg px-2 py-0.5 text-xs font-semibold text-missing-text">
        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  if (riskLevel === "medium") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-unclear-border bg-unclear-bg px-2 py-0.5 text-xs font-semibold text-unclear-text">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Medium Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-confirmed-border bg-confirmed-bg px-2 py-0.5 text-xs font-semibold text-confirmed-text">
      <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Low Risk</span>
    </span>
  );
}
