import { TO_BE_CONFIRMED } from "../core/apiContracts";
import {
  DEFAULT_ESTIMATE_CONFIG,
  formatCurrencyRange,
  formatHourRange,
} from "../core/estimator";
import { getDomainTemplate } from "../data/domainTemplates";
import type {
  AuditItem,
  BriefState,
  ChangeOrderDraft,
  Provenance,
  RequirementCategory,
  RiskLevel,
} from "../core/schemas";

export type OutreachTone = "friendly" | "direct" | "formal";

const RISK_ORDER: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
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
    case "freelancer_estimated":
      return "Freelancer-Estimated";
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

function isGenericTimelineQuestion(text: string): boolean {
  return /\b(?:date|deadline|timeline|launch|delivery|kickoff|schedule|first\s+draft|staging)\b/i.test(
    text
  );
}

/**
 * Deduplicates identical questions and merges redundant same-category timeline
 * date questions (preferring higher-risk and client-quoted items first).
 */
export function deduplicateQuestions(items: AuditItem[]): AuditItem[] {
  const seenNormalized = new Set<string>();
  let hasGenericTimelineDateQ = false;
  const result: AuditItem[] = [];

  for (const item of items) {
    const q = item.clarifyingQuestion?.trim();
    if (!q) continue;

    const norm = q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (seenNormalized.has(norm)) continue;

    if (item.category === "timeline" && isGenericTimelineQuestion(q)) {
      if (hasGenericTimelineDateQ) continue;
      hasGenericTimelineDateQ = true;
    }

    seenNormalized.add(norm);
    result.push(item);
  }

  return result;
}

function contextualizeQuestion(item: AuditItem): string {
  const q = item.clarifyingQuestion!.trim();
  const quote = item.quoteSpan?.quote.trim();
  if (
    !quote ||
    quote.length > 36 ||
    q.toLowerCase().includes(quote.toLowerCase()) ||
    item.status !== "unclear"
  ) {
    return q;
  }
  return `Regarding "${quote}" — ${q.charAt(0).toLowerCase()}${q.slice(1)}`;
}

function getSectionValueWithMarker(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : TO_BE_CONFIRMED;
}

export function formatEmailQuestions(
  state: BriefState,
  tone: OutreachTone = "friendly"
): string {
  const open = deduplicateQuestions(getOpenQuestions(state));
  const greetingName = state.clientName?.trim();
  const greeting =
    tone === "formal"
      ? greetingName
        ? `Hello ${greetingName},`
        : "Hello,"
      : tone === "direct"
        ? greetingName
          ? `Hi ${greetingName},`
          : "Hi,"
        : greetingName
          ? `Hi ${greetingName},`
          : "Hi there,";

  if (open.length === 0) {
    return [
      greeting,
      "",
      `Thanks for sharing the details for "${state.briefSummary.projectTitle}". Everything looks clear and confirmed to move forward.`,
      "",
      tone === "direct" ? "Best," : "Best regards,",
    ].join("\n");
  }

  const blockers = open.filter((item) => item.riskLevel === "high");
  const secondary = open.filter((item) => item.riskLevel !== "high");

  const lines: string[] = [];
  let runningIndex = 1;

  if (blockers.length > 0 && secondary.length > 0) {
    const primaryHeader =
      tone === "direct"
        ? "Need before starting:"
        : tone === "formal"
          ? "Key scope clarifications required:"
          : "First, a few key details to lock scope:";
    const secondaryHeader =
      tone === "direct"
        ? "Also helpful to confirm:"
        : tone === "formal"
          ? "Additional details to confirm:"
          : "Helpful to confirm when you have a minute:";

    lines.push(primaryHeader);
    for (const item of blockers) {
      lines.push(`${runningIndex}. ${contextualizeQuestion(item)}`);
      runningIndex += 1;
    }
    lines.push("");
    lines.push(secondaryHeader);
    for (const item of secondary) {
      lines.push(`${runningIndex}. ${contextualizeQuestion(item)}`);
      runningIndex += 1;
    }
    lines.push("");
  } else {
    for (const item of open) {
      lines.push(`${runningIndex}. ${contextualizeQuestion(item)}`);
      runningIndex += 1;
    }
    lines.push("");
  }

  const intro =
    tone === "direct"
      ? `Here are the open questions for ${state.briefSummary.projectTitle}:`
      : tone === "formal"
        ? `Thank you for sharing the details for ${state.briefSummary.projectTitle}. To finalize the project scope and delivery schedule, could you clarify the items below?`
        : `Thanks for sending over the details for ${state.briefSummary.projectTitle}. Before we lock scope and dates, could you confirm a few quick items?`;

  const closing =
    tone === "direct"
      ? "Reply inline and I'll lock the plan."
      : tone === "formal"
        ? "Once confirmed, I will update the project brief and share the finalized schedule."
        : "Once you reply, I'll update the brief and send over the kickoff plan.";

  return [
    greeting,
    "",
    intro,
    "",
    ...lines,
    closing,
    "",
    tone === "direct" ? "Thanks," : "Best regards,",
  ].join("\n");
}

export function formatWhatsAppQuestions(
  state: BriefState,
  tone: OutreachTone = "friendly"
): string {
  const open = deduplicateQuestions(getOpenQuestions(state));
  if (open.length === 0) {
    return `Hey! Everything for *${state.briefSummary.projectTitle}* looks clear and ready to kick off.`;
  }

  const bullets = open.map((item, idx) =>
    tone === "direct"
      ? `${idx + 1}. ${contextualizeQuestion(item)}`
      : `• ${contextualizeQuestion(item)}`
  );

  const opener =
    tone === "formal"
      ? `Hello, quick clarifications needed for *${state.briefSummary.projectTitle}*:`
      : tone === "direct"
        ? `Quick items to confirm for *${state.briefSummary.projectTitle}*:`
        : `Hey! Quick questions before we lock scope for *${state.briefSummary.projectTitle}*:`;

  const footer =
    tone === "formal"
      ? "Please let me know when convenient so I can finalize the brief."
      : tone === "direct"
        ? "Let me know on these and we can lock scope."
        : "Reply whenever you get a sec and I'll update the brief!";

  return [opener, ...bullets, footer].join("\n");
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

function resolveChangeOrderCurrency(
  state: BriefState
) {
  return (
    state.estimateConfig?.currency ??
    state.baselineSnapshot?.estimateConfig.currency ??
    DEFAULT_ESTIMATE_CONFIG.currency
  );
}

/**
 * Formats a client-ready Change Order email addendum citing exact verbatim
 * quotes from the follow-up message alongside transparent freelancer-estimated
 * effort and cost deltas.
 */
export function formatChangeOrderEmail(
  state: BriefState,
  changeOrder: ChangeOrderDraft
): string {
  const currency = resolveChangeOrderCurrency(state);
  const deltaHoursLabel =
    changeOrder.totalDeltaMaxHours > 0
      ? `+${formatHourRange(changeOrder.totalDeltaMinHours, changeOrder.totalDeltaMaxHours)}`
      : "No added build hours";
  const deltaCostLabel =
    changeOrder.totalDeltaMaxCost > 0
      ? `+${formatCurrencyRange(changeOrder.totalDeltaMinCost, changeOrder.totalDeltaMaxCost, currency)}`
      : "No cost adjustment";

  const changeBullets = changeOrder.changes.map((c, idx) => {
    const quoteLine = c.triggerQuote?.verified
      ? `   Client Quote (${c.triggerMessageLabel}): "${c.triggerQuote.quote}"`
      : `   Source: ${c.triggerMessageLabel}`;
    const effortNote =
      c.deltaMaxHours > 0
        ? `   Estimated Impact [${formatProvenanceLabel(c.provenance)}]: +${formatHourRange(c.deltaMinHours, c.deltaMaxHours)} (+${formatCurrencyRange(c.deltaMinCost, c.deltaMaxCost, currency)})`
        : `   Impact Note [${formatProvenanceLabel(c.provenance)}]: Schedule / constraint update`;

    return [
      `${idx + 1}. ${c.title}`,
      `   Locked Baseline: ${c.baselineText}`,
      `   New Request: ${c.newRequestText}`,
      quoteLine,
      effortNote,
    ].join("\n");
  });

  return [
    `Subject: Change Order Addendum — ${state.briefSummary.projectTitle}`,
    "",
    "Hi there,",
    "",
    `Thanks for your update in ${changeOrder.triggeredByMessageLabel} for "${state.briefSummary.projectTitle}". Because the items below expand or shift our previously locked scope baseline, I've summarized the exact changes and estimated impact for your approval before we proceed:`,
    "",
    ...changeBullets,
    "",
    `Total Estimated Effort Delta [Freelancer-Estimated]: ${deltaHoursLabel}`,
    `Total Estimated Cost Delta [Freelancer-Estimated]: ${deltaCostLabel}`,
    `Timeline Impact: ${changeOrder.timelineImpactSummary}`,
    "",
    "Please reply to confirm you'd like me to proceed with this Change Order addendum, or let me know if you prefer to keep these additions for Phase 2.",
    "",
    "Best regards,",
  ].join("\n");
}

/**
 * Formats a structured Markdown Change Order Addendum document with baseline vs.
 * new request comparison, verified verbatim client quotes, and cost/hour deltas.
 */
export function formatChangeOrderMarkdown(
  state: BriefState,
  changeOrder: ChangeOrderDraft
): string {
  const currency = resolveChangeOrderCurrency(state);
  const deltaHoursLabel =
    changeOrder.totalDeltaMaxHours > 0
      ? `+${formatHourRange(changeOrder.totalDeltaMinHours, changeOrder.totalDeltaMaxHours)}`
      : "0 hrs";
  const deltaCostLabel =
    changeOrder.totalDeltaMaxCost > 0
      ? `+${formatCurrencyRange(changeOrder.totalDeltaMinCost, changeOrder.totalDeltaMaxCost, currency)}`
      : formatCurrencyRange(0, 0, currency);

  const rows = changeOrder.changes.map((c, idx) => {
    const quoteText = c.triggerQuote?.verified
      ? `"${c.triggerQuote.quote}" (${c.triggerMessageLabel})`
      : c.triggerMessageLabel;
    const hoursText =
      c.deltaMaxHours > 0
        ? `+${formatHourRange(c.deltaMinHours, c.deltaMaxHours)}`
        : "Schedule / Constraint";
    const costText =
      c.deltaMaxCost > 0
        ? `+${formatCurrencyRange(c.deltaMinCost, c.deltaMaxCost, currency)}`
        : "—";

    return [
      `### ${idx + 1}. ${c.title}`,
      `- **Locked Baseline:** ${c.baselineText}`,
      `- **New Client Request:** ${c.newRequestText}`,
      `- **Verified Client Quote:** ${quoteText}`,
      `- **Delta Effort [${formatProvenanceLabel(c.provenance)}]:** ${hoursText} | **Delta Cost:** ${costText}`,
    ].join("\n");
  });

  const baselineSummaryLine = state.baselineSnapshot
    ? `**Baseline Locked:** ${state.baselineSnapshot.lockedAt} (${formatHourRange(state.baselineSnapshot.totalMinHours, state.baselineSnapshot.totalMaxHours)} / ${formatCurrencyRange(state.baselineSnapshot.totalMinCost, state.baselineSnapshot.totalMaxCost, currency)})`
    : "**Baseline Locked:** Active session baseline";

  return [
    `# Change Order Addendum — ${state.briefSummary.projectTitle}`,
    "",
    baselineSummaryLine,
    `**Triggered By:** ${changeOrder.triggeredByMessageLabel} | **Generated:** ${changeOrder.createdAt}`,
    "",
    "## Summary of Scope & Schedule Delta",
    `- **Estimated Effort Delta [${formatProvenanceLabel("freelancer_estimated")}]:** ${deltaHoursLabel}`,
    `- **Estimated Cost Delta [${formatProvenanceLabel("freelancer_estimated")}]:** ${deltaCostLabel}`,
    `- **Timeline Impact:** ${changeOrder.timelineImpactSummary}`,
    "",
    "## Verified Scope Changes (Baseline vs. New Request)",
    "",
    ...rows,
  ].join("\n");
}
