import { TO_BE_CONFIRMED } from "./apiContracts";
import { getDomainTemplate } from "./domainTemplates";
import type {
  AuditItem,
  BriefState,
  ChecklistItem,
  ProjectDomain,
  ReadinessScore,
  ReconcileResponse,
} from "./schemas";

function computeReadiness(auditItems: AuditItem[]): ReadinessScore {
  const active = auditItems.filter((item) => !item.dismissed);
  const dismissedCount = auditItems.length - active.length;
  const confirmedCount = active.filter((i) => i.status === "confirmed").length;
  const unclearCount = active.filter((i) => i.status === "unclear").length;
  const missingCount = active.filter((i) => i.status === "missing").length;
  const highRiskGapCount = active.filter(
    (i) => (i.status === "unclear" || i.status === "missing") && i.riskLevel === "high"
  ).length;
  const totalActiveCount = active.length;
  const percentage =
    totalActiveCount === 0
      ? auditItems.length === 0
        ? 0
        : 100
      : Math.round(((confirmedCount + unclearCount * 0.25) / totalActiveCount) * 100);

  let riskTier: "low" | "medium" | "high" = "medium";
  if (auditItems.length === 0 || percentage < 45 || highRiskGapCount >= 3) {
    riskTier = "high";
  } else if (percentage >= 75 && highRiskGapCount === 0) {
    riskTier = "low";
  }

  return {
    confirmedCount,
    unclearCount,
    missingCount,
    dismissedCount,
    totalActiveCount,
    highRiskGapCount,
    percentage,
    riskTier,
  };
}

export function buildMockAuditState(
  rawText: string,
  domain: ProjectDomain
): BriefState {
  const now = new Date().toISOString();
  const template = getDomainTemplate(domain);
  const firstSentence = rawText.trim().split(/[\n.!?]/)[0]?.trim() || rawText.trim();
  const quoteText = firstSentence.slice(0, Math.min(80, firstSentence.length));
  const startOffset = Math.max(0, rawText.indexOf(quoteText));

  const auditItems: AuditItem[] = [
    {
      id: "mock-confirmed-1",
      category: "deliverables",
      title: "Initial Client Request Scope",
      detail: quoteText,
      status: "confirmed",
      provenance: "client_quoted",
      riskLevel: "low",
      riskRationale: "Directly stated in the client's initial message.",
      quoteSpan: {
        messageIndex: 0,
        quote: quoteText,
        start: startOffset,
        end: startOffset + quoteText.length,
        verified: true,
      },
      clarifyingQuestion: null,
      quickOptions: [],
      freelancerNote: null,
      dismissed: false,
    },
    ...template.expectedDecisions.slice(1, 5).map((decision, idx) => ({
      id: `mock-missing-${idx + 1}`,
      category: decision.category,
      title: decision.title,
      detail: TO_BE_CONFIRMED,
      status: "missing" as const,
      provenance: "to_be_confirmed" as const,
      riskLevel: decision.riskLevel,
      riskRationale: decision.riskRationale,
      quoteSpan: null,
      clarifyingQuestion: decision.clarifyingQuestion,
      quickOptions: decision.quickOptions,
      freelancerNote: null,
      dismissed: false,
    })),
  ];

  const checklist: ChecklistItem[] = [
    {
      id: "chk-1",
      title: "Review initial request & confirm core deliverables",
      category: "deliverables",
      completed: false,
      blocked: false,
      blockedByAuditItemIds: [],
      blockedReason: null,
      provenance: "client_quoted",
    },
    {
      id: "chk-2",
      title: "Lock target launch date & milestone schedule",
      category: "timeline",
      completed: false,
      blocked: true,
      blockedByAuditItemIds: auditItems
        .filter((i) => i.status !== "confirmed")
        .map((i) => i.id),
      blockedReason: "Waiting on client confirmation for missing scope details.",
      provenance: "to_be_confirmed",
    },
  ];

  return {
    id: `brief_${Date.now()}`,
    domain,
    createdAt: now,
    updatedAt: now,
    mode: "mock",
    messages: [
      {
        id: "msg-0",
        index: 0,
        label: "Initial Request",
        rawText,
        timestamp: now,
      },
    ],
    auditItems,
    briefSummary: {
      projectTitle: `${template.label} Brief`,
      deliverables: quoteText,
      features: TO_BE_CONFIRMED,
      constraints: TO_BE_CONFIRMED,
      timeline: TO_BE_CONFIRMED,
      responsibilities: TO_BE_CONFIRMED,
      definitionOfDone: TO_BE_CONFIRMED,
    },
    checklist,
    readinessScore: computeReadiness(auditItems),
  };
}

export function buildMockReconcileResult(
  currentState: BriefState,
  replyText: string
): ReconcileResponse {
  const now = new Date().toISOString();
  const nextIndex = currentState.messages.length;
  const trimmedQuote = replyText.trim().slice(0, Math.min(90, replyText.trim().length));
  const start = Math.max(0, replyText.indexOf(trimmedQuote));

  const resolvedItemIds: string[] = [];
  const updatedAuditItems = currentState.auditItems.map((item) => {
    if (
      resolvedItemIds.length === 0 &&
      !item.dismissed &&
      (item.status === "missing" || item.status === "unclear")
    ) {
      resolvedItemIds.push(item.id);
      return {
        ...item,
        status: "confirmed" as const,
        provenance: "client_quoted" as const,
        detail: trimmedQuote,
        quoteSpan: {
          messageIndex: nextIndex,
          quote: trimmedQuote,
          start,
          end: start + trimmedQuote.length,
          verified: true,
        },
        clarifyingQuestion: null,
      };
    }
    return item;
  });

  let unblockedChecklistCount = 0;
  const updatedChecklist = currentState.checklist.map((chk) => {
    const remainingBlockers = chk.blockedByAuditItemIds.filter(
      (id) => !resolvedItemIds.includes(id)
    );
    const shouldUnblock = chk.blocked && remainingBlockers.length === 0;
    if (shouldUnblock) {
      unblockedChecklistCount += 1;
    }
    return {
      ...chk,
      blocked: remainingBlockers.length > 0,
      blockedByAuditItemIds: remainingBlockers,
      blockedReason: remainingBlockers.length > 0 ? chk.blockedReason : null,
      provenance:
        remainingBlockers.length === 0 && chk.provenance === "to_be_confirmed"
          ? ("client_quoted" as const)
          : chk.provenance,
    };
  });

  const stillUnresolvedCount = updatedAuditItems.filter(
    (i) => !i.dismissed && (i.status === "unclear" || i.status === "missing")
  ).length;

  const updatedState: BriefState = {
    ...currentState,
    updatedAt: now,
    messages: [
      ...currentState.messages,
      {
        id: `msg-${nextIndex}`,
        index: nextIndex,
        label: `Client Reply #${nextIndex}`,
        rawText: replyText,
        timestamp: now,
      },
    ],
    auditItems: updatedAuditItems,
    checklist: updatedChecklist,
    readinessScore: computeReadiness(updatedAuditItems),
  };

  return {
    updatedState,
    reconciliationSummary: {
      resolvedCount: resolvedItemIds.length,
      resolvedItemIds,
      newlyFlaggedVagueCount: 0,
      newItemIds: [],
      unblockedChecklistCount,
      stillUnresolvedCount,
      message: `${resolvedItemIds.length} gap(s) resolved with verified quotes.`,
    },
  };
}
