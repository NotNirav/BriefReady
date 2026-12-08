import { TO_BE_CONFIRMED } from "../core/apiContracts";
import { getDomainTemplate } from "../data/domainTemplates";
import type {
  AuditItem,
  BriefState,
  Provenance,
  RequirementCategory,
  RiskLevel,
} from "../core/schemas";

const RISK_ORDER: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const RISK_GROUP_LABELS: Record<RiskLevel, string> = {
  high: "High Priority",
  medium: "Medium Priority",
  low: "Low Priority",
};

const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  deliverables: "Deliverables",
  features: "Features",
  constraints: "Constraints",
  timeline: "Timeline",
  responsibilities: "Responsibilities",
  definition_of_done: "Definition of Done",
};

export function formatProvenanceLabel(provenance: Provenance): string {
  switch (provenance) {
    case "client_quoted":
      return "Client-Quoted";
    case "freelancer_clarified":
      return "Freelancer-Clarified";
    case "to_be_confirmed":
      return TO_BE_CONFIRMED;
  }
}

export function getOpenQuestions(state: BriefState): AuditItem[] {
  return state.auditItems
    .filter(
      (item) =>
        !item.dismissed &&
        (item.status === "unclear" || item.status === "missing") &&
        Boolean(item.clarifyingQuestion?.trim())
    )
    .sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]);
}

function getSectionValueWithMarker(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : TO_BE_CONFIRMED;
}

export function formatEmailQuestions(state: BriefState): string {
  const open = getOpenQuestions(state);
  if (open.length === 0) {
    return [
      "Hi there,",
      "",
      `Thanks for sharing the details for "${state.briefSummary.projectTitle}". Everything looks clear and confirmed to move forward!`,
      "",
      "Best regards,",
    ].join("\n");
  }

  const sections: string[] = [];
  let runningIndex = 1;

  for (const risk of ["high", "medium", "low"] as const) {
    const group = open.filter((item) => item.riskLevel === risk);
    if (group.length === 0) continue;

    sections.push(`${RISK_GROUP_LABELS[risk]}:`);
    for (const item of group) {
      sections.push(
        `${runningIndex}. [${risk.toUpperCase()} PRIORITY] ${item.clarifyingQuestion!.trim()}`
      );
      runningIndex += 1;
    }
    sections.push("");
  }

  return [
    "Hi there,",
    "",
    `Thanks for sending over the details for ${state.briefSummary.projectTitle}. Before we lock the scope and timeline, could you confirm a few quick items?`,
    "",
    ...sections,
    "Once you reply, I'll update the brief and send the final kickoff plan.",
    "",
    "Best regards,",
  ].join("\n");
}

export function formatWhatsAppQuestions(state: BriefState): string {
  const open = getOpenQuestions(state);
  if (open.length === 0) {
    return `Hey! Everything for *${state.briefSummary.projectTitle}* looks clear — ready to kick off!`;
  }

  const bullets = open.map(
    (item) =>
      `• [${item.riskLevel.toUpperCase()}] ${item.clarifyingQuestion!.trim()}`
  );
  return [
    `Hey! Quick questions before we lock scope for *${state.briefSummary.projectTitle}*:`,
    ...bullets,
    "Reply whenever you get a sec and I'll update the brief!",
  ].join("\n");
}

function formatChecklistLine(item: BriefState["checklist"][number]): string {
  const mark = item.completed ? "x" : " ";
  const provenanceTag = `[${formatProvenanceLabel(item.provenance)}]`;
  const statusSuffix = item.blocked
    ? ` (BLOCKED: ${item.blockedReason ?? "Pending confirmation"})`
    : "";
  return `- [${mark}] ${item.title} ${provenanceTag}${statusSuffix}`;
}

function formatAuditBullet(state: BriefState, item: AuditItem): string {
  const categoryLabel = CATEGORY_LABELS[item.category];
  const provenanceLabel = formatProvenanceLabel(item.provenance);
  const statusLabel = item.status.toUpperCase();
  const detailText =
    item.status === "missing"
      ? TO_BE_CONFIRMED
      : getSectionValueWithMarker(item.detail);

  let quoteNote = "";
  if (item.quoteSpan?.verified) {
    const msgLabel =
      state.messages[item.quoteSpan.messageIndex]?.label ??
      `Message #${item.quoteSpan.messageIndex + 1}`;
    quoteNote = ` — Quote (${msgLabel}): "${item.quoteSpan.quote}"`;
  } else if (item.provenance === "freelancer_clarified" && item.freelancerNote) {
    quoteNote = ` — Note: ${item.freelancerNote}`;
  }

  return `- **[${statusLabel} | ${provenanceLabel} | ${item.riskLevel.toUpperCase()} Risk]** (${categoryLabel}) **${item.title}**: ${detailText}${quoteNote}`;
}

export function formatMarkdownBrief(state: BriefState): string {
  const summary = state.briefSummary;
  const domainLabel = getDomainTemplate(state.domain).label;
  const open = getOpenQuestions(state);
  const activeAudit = state.auditItems.filter((item) => !item.dismissed);
  const checklistLines = state.checklist.map(formatChecklistLine);

  const briefSections: Array<[string, string]> = [
    ["Deliverables", summary.deliverables],
    ["Features", summary.features],
    ["Constraints", summary.constraints],
    ["Timeline", summary.timeline],
    ["Responsibilities", summary.responsibilities],
    ["Definition of Done", summary.definitionOfDone],
  ];

  return [
    `# ${summary.projectTitle}`,
    "",
    `**Domain:** ${domainLabel} | **Scope Readiness:** ${state.readinessScore.percentage}% (${state.readinessScore.riskTier.toUpperCase()} Risk)`,
    `**Breakdown:** ${state.readinessScore.confirmedCount} Confirmed · ${state.readinessScore.unclearCount} Unclear · ${state.readinessScore.missingCount} ${TO_BE_CONFIRMED}`,
    "",
    "## Project Brief",
    ...briefSections.map(
      ([label, value]) => `- **${label}:** ${getSectionValueWithMarker(value)}`
    ),
    "",
    "## Requirement Audit & Provenance",
    ...(activeAudit.length > 0
      ? activeAudit.map((item) => formatAuditBullet(state, item))
      : [`- No active requirement audit items (${TO_BE_CONFIRMED}).`]),
    "",
    "## Deliverables Checklist",
    ...(checklistLines.length > 0
      ? checklistLines
      : ["- No checklist items yet."]),
    "",
    "## Open Client Questions",
    ...(open.length > 0
      ? open.map(
          (q, i) =>
            `${i + 1}. **[${q.riskLevel.toUpperCase()} Risk | ${TO_BE_CONFIRMED}]** ${q.clarifyingQuestion!.trim()}`
        )
      : ["None — all items confirmed."]),
  ].join("\n");
}

export function formatPlainTextBrief(state: BriefState): string {
  const summary = state.briefSummary;
  const domainLabel = getDomainTemplate(state.domain).label;
  const open = getOpenQuestions(state);
  const activeAudit = state.auditItems.filter((item) => !item.dismissed);

  const checklistLines = state.checklist.map((item) => {
    const mark = item.completed ? "[x]" : "[ ]";
    const blocked = item.blocked
      ? ` [BLOCKED: ${item.blockedReason ?? "Pending confirmation"}]`
      : "";
    return `${mark} ${item.title} (${formatProvenanceLabel(item.provenance)})${blocked}`;
  });

  return [
    summary.projectTitle.toUpperCase(),
    `Domain: ${domainLabel}`,
    `Scope Readiness: ${state.readinessScore.percentage}% (${state.readinessScore.riskTier.toUpperCase()} Risk)`,
    `Counts: ${state.readinessScore.confirmedCount} Confirmed, ${state.readinessScore.unclearCount} Unclear, ${state.readinessScore.missingCount} ${TO_BE_CONFIRMED}`,
    "",
    "PROJECT BRIEF",
    `Deliverables: ${getSectionValueWithMarker(summary.deliverables)}`,
    `Features: ${getSectionValueWithMarker(summary.features)}`,
    `Constraints: ${getSectionValueWithMarker(summary.constraints)}`,
    `Timeline: ${getSectionValueWithMarker(summary.timeline)}`,
    `Responsibilities: ${getSectionValueWithMarker(summary.responsibilities)}`,
    `Definition of Done: ${getSectionValueWithMarker(summary.definitionOfDone)}`,
    "",
    "REQUIREMENT PROVENANCE",
    ...(activeAudit.length > 0
      ? activeAudit.map((item) => {
          const detailText =
            item.status === "missing"
              ? TO_BE_CONFIRMED
              : getSectionValueWithMarker(item.detail);
          return `- [${item.status.toUpperCase()} | ${formatProvenanceLabel(item.provenance)}] ${item.title}: ${detailText}`;
        })
      : [`- ${TO_BE_CONFIRMED}`]),
    "",
    "DELIVERABLES CHECKLIST",
    ...(checklistLines.length > 0 ? checklistLines : ["- None"]),
    "",
    "OPEN CLIENT QUESTIONS",
    ...(open.length > 0
      ? open.map(
          (q, i) =>
            `${i + 1}. [${q.riskLevel.toUpperCase()}] ${q.clarifyingQuestion!.trim()}`
        )
      : ["None — all items confirmed."]),
  ].join("\n");
}
