import type { AuditItem, BriefState } from "./schemas";

function getOpenQuestions(state: BriefState): AuditItem[] {
  return state.auditItems.filter(
    (item) =>
      !item.dismissed &&
      (item.status === "unclear" || item.status === "missing") &&
      Boolean(item.clarifyingQuestion)
  );
}

export function formatEmailQuestions(state: BriefState): string {
  const open = getOpenQuestions(state);
  if (open.length === 0) {
    return `Hi there,\n\nThanks for sharing the details for "${state.briefSummary.projectTitle}". Everything looks clear to move forward!\n\nBest regards,`;
  }

  const lines = open.map(
    (item, idx) =>
      `${idx + 1}. [${item.riskLevel.toUpperCase()} PRIORITY] ${item.clarifyingQuestion}`
  );

  return [
    "Hi there,",
    "",
    `Thanks for sending over the details for ${state.briefSummary.projectTitle}. Before we lock the scope and timeline, could you confirm a few quick items?`,
    "",
    ...lines,
    "",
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

  const bullets = open.map((item) => `• ${item.clarifyingQuestion}`);
  return [
    `Hey! Quick questions before we lock scope for *${state.briefSummary.projectTitle}*:`,
    ...bullets,
    "Reply whenever you get a sec and I'll update the brief!",
  ].join("\n");
}

export function formatMarkdownBrief(state: BriefState): string {
  const summary = state.briefSummary;
  const open = getOpenQuestions(state);
  const checklistLines = state.checklist.map((c) => {
    const mark = c.completed ? "x" : " ";
    const status = c.blocked ? ` (BLOCKED: ${c.blockedReason ?? "Pending confirmation"})` : "";
    return `- [${mark}] ${c.title}${status}`;
  });

  return [
    `# ${summary.projectTitle}`,
    "",
    `**Scope Readiness:** ${state.readinessScore.percentage}% (${state.readinessScore.riskTier.toUpperCase()} Risk)`,
    "",
    "## Project Brief",
    `- **Deliverables:** ${summary.deliverables}`,
    `- **Features:** ${summary.features}`,
    `- **Constraints:** ${summary.constraints}`,
    `- **Timeline:** ${summary.timeline}`,
    `- **Responsibilities:** ${summary.responsibilities}`,
    `- **Definition of Done:** ${summary.definitionOfDone}`,
    "",
    "## Deliverables Checklist",
    ...(checklistLines.length > 0 ? checklistLines : ["- No checklist items yet."]),
    "",
    "## Open Client Questions",
    ...(open.length > 0
      ? open.map((q, i) => `${i + 1}. (${q.riskLevel}) ${q.clarifyingQuestion}`)
      : ["None — all items confirmed."]),
  ].join("\n");
}

export function formatPlainTextBrief(state: BriefState): string {
  const summary = state.briefSummary;
  return [
    `${summary.projectTitle.toUpperCase()}`,
    `Scope Readiness: ${state.readinessScore.percentage}% (${state.readinessScore.riskTier.toUpperCase()} Risk)`,
    "",
    `Deliverables: ${summary.deliverables}`,
    `Features: ${summary.features}`,
    `Constraints: ${summary.constraints}`,
    `Timeline: ${summary.timeline}`,
    `Responsibilities: ${summary.responsibilities}`,
    `Definition of Done: ${summary.definitionOfDone}`,
  ].join("\n");
}
