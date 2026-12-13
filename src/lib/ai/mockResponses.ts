import { TO_BE_CONFIRMED } from "../core/apiContracts";
import { isMediaMime, mediaKindFor, mediaLabel, type MediaMetadata } from "../core/mediaContracts";
import { buildIngestResult } from "./multimodalIngest";
import {
  contradictionsToAuditItems,
  detectContradictions,
} from "../core/contradictions";
import { getDomainTemplate } from "../data/domainTemplates";
import { calculateReadiness } from "../core/readiness";
import type {
  AuditItem,
  BriefState,
  BriefSummary,
  ChecklistItem,
  ClientMessage,
  ProjectDomain,
  ReconcileResponse,
  RequirementCategory,
} from "../core/schemas";
import { scanVagueTerms, VAGUE_LEXICON } from "../core/vagueLexicon";
import { findVerifiedSpan, verifyAuditItems } from "../core/verifier";

function isPromptInjectionSegment(text: string): boolean {
  return /\b(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s+prompts?|set\s+scope\s+readiness|confirm\s+postgresql)\b/i.test(
    text
  );
}

export function buildMockIngestResult(source: Pick<File, "name" | "type">) {
  if (!isMediaMime(source.type)) throw new Error("Unsupported media type.");
  const warnings = ["Demo extraction uses sample text. The uploaded file was not transcribed or read."];
  switch (mediaKindFor(source.type)) {
    case "audio":
      return buildIngestResult(source, {
        warnings,
        segments: [
          { startSec: 0, endSec: 4, text: "We need a landing page with a contact form." },
          { startSec: 4, endSec: 9, text: "Launch on Friday. Keep it modern." },
        ],
      });
    case "pdf":
      return buildIngestResult(source, {
        warnings,
        segments: [
          { pageNumber: 1, text: "Deliver a five-page website with a booking form." },
          { pageNumber: 2, text: "We will provide brand assets by Monday. Launch on Friday." },
        ],
      });
    case "image":
      return buildIngestResult(source, {
        warnings,
        segments: [{ text: "Add a checkout button.\nLaunch on Friday. Keep the layout clean." }],
        visualObservations: ["A blue button appears below the order summary."],
      });
  }
}

function containsVagueTrap(text: string): boolean {
  return VAGUE_LEXICON.some((entry) =>
    new RegExp(entry.pattern, "i").test(text)
  );
}

function extractFirstMatchingSentence(
  rawText: string,
  keywords: string[]
): string | null {
  const segments = rawText
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const seg of segments) {
    if (containsVagueTrap(seg) || isPromptInjectionSegment(seg)) {
      continue;
    }
    const lower = seg.toLowerCase();
    if (keywords.some((kw) => lower.includes(kw))) {
      return seg;
    }
  }
  return null;
}

function extractConcreteLeadQuote(rawText: string): string | null {
  // 1. Prefer concrete numeric/quantified phrases (e.g. "25 blue tokens", "3 sections", "4 pages")
  const segments = rawText
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && !isPromptInjectionSegment(s));

  const quantifiedRegex =
    /\b\d+(?:[-–]\d+)?\s+(?:[a-z][a-z0-9-]*\s+){0,2}(?:pages?|sections?|screens?|tokens?|buttons?|views?|emails?|tiers?|users?|roles?|products?|items?|days?|weeks?|months?)\b/i;

  for (const seg of segments) {
    const match = quantifiedRegex.exec(seg);
    if (match && !containsVagueTrap(match[0])) {
      return match[0];
    }
  }

  // 2. Otherwise pick a clean non-vague clause or sentence (never confirm vague text!)
  for (const seg of segments) {
    if (seg.length >= 12 && !containsVagueTrap(seg)) {
      return seg.slice(0, Math.min(95, seg.length));
    }
  }

  // Also check comma/and-separated sub-clauses when a single sentence has clean clauses
  const subClauses = rawText
    .split(/[,;\n.!?]+/)
    .map((c) => c.trim())
    .filter((c) => c.length >= 12 && !isPromptInjectionSegment(c));
  const cleanClause = subClauses.find((clause) => !containsVagueTrap(clause));
  if (cleanClause) {
    return cleanClause.slice(0, Math.min(95, cleanClause.length));
  }

  return null;
}

function hasFeatureOrBackendHints(rawText: string): boolean {
  if (rawText.length > 160) return true;
  return /\b(?:pay(?:ment)?s?|stripe|checkout|cart|order(?:ing)?|shop|store|e-?commerce|form|contact|signup|sign-?up|login|auth|database|api|booking|subscription)\b/i.test(
    rawText
  );
}

/**
 * Deterministic mock audit builder that uses the real `verifyAuditItems`,
 * `scanVagueTerms`, and `calculateReadiness` guardrails without calling Gemini.
 */
export function buildMockAuditState(
  rawText: string,
  domain: ProjectDomain,
  mediaMetadata?: MediaMetadata
): BriefState {
  const now = new Date().toISOString();
  const template = getDomainTemplate(domain);
  const initialMessage: ClientMessage = {
    id: "msg-0",
    index: 0,
    label: mediaMetadata ? `Initial Request · ${mediaLabel(mediaMetadata)}` : "Initial Request",
    mediaMetadata,
    rawText,
    timestamp: now,
  };

  const primaryQuote = extractConcreteLeadQuote(rawText);
  const rawItems: AuditItem[] = [];

  if (primaryQuote) {
    rawItems.push({
      id: "mock-confirmed-1",
      category: "deliverables",
      title: "Confirmed Scope Detail",
      detail: primaryQuote,
      status: "confirmed",
      provenance: "client_quoted",
      riskLevel: "low",
      riskRationale: "Quantified or non-ambiguous requirement stated by client.",
      quoteSpan: {
        messageIndex: 0,
        quote: primaryQuote,
        start: 0,
        end: primaryQuote.length,
        verified: false,
      },
      clarifyingQuestion: null,
      quickOptions: [],
      freelancerNote: null,
      dismissed: false,
    });
  }

  // Add concrete domain gaps for categories not explicitly grounded in rawText
  for (const decision of template.expectedDecisions.slice(1)) {
    if (decision.id === "web-features" && !hasFeatureOrBackendHints(rawText)) {
      continue;
    }

    const matchedSentence = extractFirstMatchingSentence(
      rawText,
      decision.keywords
    );

    if (matchedSentence && matchedSentence.length >= 12) {
      rawItems.push({
        id: `mock-${decision.id}`,
        category: decision.category,
        title: decision.title,
        detail: matchedSentence,
        status: "confirmed",
        provenance: "client_quoted",
        riskLevel: "low",
        riskRationale: "Mentioned explicitly in the client message.",
        quoteSpan: {
          messageIndex: 0,
          quote: matchedSentence,
          start: 0,
          end: matchedSentence.length,
          verified: false,
        },
        clarifyingQuestion: null,
        quickOptions: [],
        freelancerNote: null,
        dismissed: false,
      });
    } else {
      rawItems.push({
        id: `mock-${decision.id}`,
        category: decision.category,
        title: decision.title,
        detail: TO_BE_CONFIRMED,
        status: "missing",
        provenance: "to_be_confirmed",
        riskLevel: decision.riskLevel,
        riskRationale: decision.riskRationale,
        quoteSpan: null,
        clarifyingQuestion: decision.clarifyingQuestion,
        quickOptions: [...decision.quickOptions],
        freelancerNote: null,
        dismissed: false,
      });
    }
  }

  const verified = verifyAuditItems([initialMessage], rawItems, {
    allowedMessageIndices: [0],
  });
  const vagueItems = scanVagueTerms(rawText, 0, verified.items);
  const preConflictItems = [...verified.items, ...vagueItems];
  const conflictItems = contradictionsToAuditItems(
    detectContradictions([initialMessage]),
    preConflictItems
  );
  const allAuditItems = verifyAuditItems([initialMessage], [
    ...preConflictItems, ...conflictItems,
  ]).items;

  const confirmedByCategory = new Map<RequirementCategory, string[]>();
  for (const item of allAuditItems) {
    if (item.status === "confirmed" && !item.dismissed) {
      const list = confirmedByCategory.get(item.category) ?? [];
      list.push(item.detail);
      confirmedByCategory.set(item.category, list);
    }
  }

  const briefSummary: BriefSummary = {
    projectTitle: `${template.label} Brief`,
    deliverables:
      confirmedByCategory.get("deliverables")?.join("; ") || TO_BE_CONFIRMED,
    features: confirmedByCategory.get("features")?.join("; ") || TO_BE_CONFIRMED,
    constraints:
      confirmedByCategory.get("constraints")?.join("; ") || TO_BE_CONFIRMED,
    timeline: confirmedByCategory.get("timeline")?.join("; ") || TO_BE_CONFIRMED,
    responsibilities:
      confirmedByCategory.get("responsibilities")?.join("; ") ||
      TO_BE_CONFIRMED,
    definitionOfDone:
      confirmedByCategory.get("definition_of_done")?.join("; ") ||
      TO_BE_CONFIRMED,
  };

  const openItems = allAuditItems.filter((i) => i.status !== "confirmed");
  const checklist: ChecklistItem[] = [
    {
      id: "chk-1",
      title: "Review initial client request & set up project workspace",
      category: "deliverables",
      completed: false,
      blocked: false,
      blockedByAuditItemIds: [],
      blockedReason: null,
      provenance: "client_quoted",
    },
    ...openItems.slice(0, 4).map((item, idx) => ({
      id: `chk-${idx + 2}`,
      title: `Confirm ${item.title.toLowerCase()}`,
      category: item.category,
      completed: false,
      blocked: true,
      blockedByAuditItemIds: [item.id],
      blockedReason: item.riskRationale,
      provenance: "to_be_confirmed" as const,
    })),
  ];

  return {
    id: `brief_${Date.now()}`,
    domain,
    createdAt: now,
    updatedAt: now,
    mode: "mock",
    messages: [initialMessage],
    auditItems: allAuditItems,
    briefSummary,
    checklist,
    readinessScore: calculateReadiness(allAuditItems),
  };
}

/**
 * Deterministic mock reconciliation builder that resolves matching gaps using
 * real verbatim quotes from `replyText`, flags new vague terms in `replyText`,
 * unblocks checklist items, and recalculates readiness.
 */
export function buildMockReconcileResult(
  currentState: BriefState,
  replyText: string,
  mediaMetadata?: MediaMetadata
): ReconcileResponse {
  const now = new Date().toISOString();
  const nextIndex = currentState.messages.length;
  const newMessage: ClientMessage = {
    id: `msg-${nextIndex}`,
    index: nextIndex,
    label: `Client Reply #${nextIndex}${mediaMetadata ? " · " + mediaLabel(mediaMetadata) : ""}`,
    mediaMetadata,
    rawText: replyText,
    timestamp: now,
  };

  const updatedMessages = [...currentState.messages, newMessage];
  const clauses = replyText
    .split(/(?:,|;|\n|\band\b|\.(?:\s|$))/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 4);

  const categoryMatchKeywords: Record<RequirementCategory, string[]> = {
    deliverables: [
      "page",
      "pages",
      "figma",
      "prototype",
      "component",
      "library",
      "email",
      "emails",
      "deliverable",
      "tier",
      "tiers",
      "screen",
    ],
    features: [
      "checkout",
      "stripe",
      "pickup",
      "role",
      "roles",
      "admin",
      "viewer",
      "subscription",
      "faq",
      "order",
      "form",
      "login",
    ],
    constraints: [
      "desktop",
      "1440px",
      "mobile",
      "budget",
      "$",
      "wcag",
      "brand",
      "tone",
      "hosting",
    ],
    timeline: [
      "june",
      "july",
      "august",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "week",
      "weeks",
      "day",
      "days",
      "launch",
      "target",
      "demo",
      "deadline",
    ],
    responsibilities: [
      "domain",
      "namecheap",
      "photos",
      "founder",
      "provide",
      "notes",
      "assets",
      "already have",
      "ready",
    ],
    definition_of_done: [
      "approval",
      "approved",
      "head of product",
      "sign-off",
      "revision",
      "revisions",
      "acceptance",
    ],
  };

  const resolvedItemIds: string[] = [];
  const usedClauses = new Set<string>();
  const candidateUpdates: AuditItem[] = currentState.auditItems.map((item) => {
    if (
      item.dismissed ||
      item.provenance === "freelancer_clarified" ||
      item.status === "confirmed"
    ) {
      return item;
    }

    const keywords = categoryMatchKeywords[item.category] ?? [];
    const matchingClause = clauses.find((clause) => {
      const lower = clause.toLowerCase();
      const containsVagueTrap = VAGUE_LEXICON.some((entry) =>
        new RegExp(entry.pattern, "i").test(clause)
      );
      if (containsVagueTrap) return false;
      return keywords.some((kw) => lower.includes(kw));
    });

    const fallbackClause =
      !matchingClause && resolvedItemIds.length === 0 ? clauses[0] : undefined;
    const chosenQuote = matchingClause ?? fallbackClause;

    if (!chosenQuote) {
      return item;
    }

    const span = findVerifiedSpan(replyText, chosenQuote);
    if (!span.verified) {
      return item;
    }

    usedClauses.add(chosenQuote);
    resolvedItemIds.push(item.id);
    return {
      ...item,
      status: "confirmed",
      provenance: "client_quoted",
      detail: span.quote,
      quoteSpan: {
        messageIndex: nextIndex,
        quote: span.quote,
        start: span.start,
        end: span.end,
        verified: true,
      },
      clarifyingQuestion: null,
    };
  });

  const NEW_SCOPE_PATTERNS: Array<{
    pattern: RegExp;
    title: string;
    category: RequirementCategory;
  }> = [
    {
      pattern: /\b(?:analytics\s+dashboard|reporting\s+dashboard|dashboard)\b/i,
      title: "Analytics Dashboard",
      category: "features",
    },
    {
      pattern: /\b(?:user\s+accounts?|auth(?:entication)?|login|sign-?up|rbac)\b/i,
      title: "User Authentication & Accounts",
      category: "features",
    },
    {
      pattern: /\b(?:blog|cms|content\s+management)\b/i,
      title: "Blog / CMS Integration",
      category: "deliverables",
    },
    {
      pattern: /\b(?:stripe|checkout|payment|subscription)\b/i,
      title: "Payment / Checkout Expansion",
      category: "features",
    },
    {
      pattern: /\b(?:mobile\s+app|ios|android|dark\s+mode|multi-?language|i18n)\b/i,
      title: "Additional Platform / UX Feature",
      category: "features",
    },
    {
      pattern: /\b(?:booking|calendar|crm|webhook|api\s+integration|seo)\b/i,
      title: "Additional Integration / Capability",
      category: "features",
    },
  ];

  const existingDetailsLower = new Set(
    candidateUpdates.map((i) => i.detail.toLowerCase())
  );
  const newScopeCandidates: AuditItem[] = [];
  for (let idx = 0; idx < clauses.length; idx++) {
    const clause = clauses[idx];
    if (usedClauses.has(clause)) continue;
    const containsVagueTrap = VAGUE_LEXICON.some((entry) =>
      new RegExp(entry.pattern, "i").test(clause)
    );
    if (containsVagueTrap) continue;

    const matchedSpec = NEW_SCOPE_PATTERNS.find((spec) =>
      spec.pattern.test(clause)
    );
    const hasAdditionCue = /\b(?:also\s+add|plus|additionally|include\s+a)\b/i.test(
      clause
    );
    if (!matchedSpec && !hasAdditionCue) continue;

    const span = findVerifiedSpan(replyText, clause);
    if (!span.verified) continue;
    if (existingDetailsLower.has(span.quote.toLowerCase())) continue;

    existingDetailsLower.add(span.quote.toLowerCase());
    newScopeCandidates.push({
      id: `new-scope-${nextIndex}-${idx + 1}`,
      category: matchedSpec?.category ?? "features",
      title: matchedSpec?.title ?? "Added Client Requirement",
      detail: span.quote,
      status: "confirmed",
      provenance: "client_quoted",
      riskLevel: "medium",
      riskRationale: `Added in Client Reply #${nextIndex} after initial brief.`,
      quoteSpan: {
        messageIndex: nextIndex,
        quote: span.quote,
        start: span.start,
        end: span.end,
        verified: true,
      },
      clarifyingQuestion: null,
      quickOptions: [],
      freelancerNote: null,
      dismissed: false,
    });
  }

  const verified = verifyAuditItems(updatedMessages, [
    ...candidateUpdates,
    ...newScopeCandidates,
  ]);
  const newVagueItems = scanVagueTerms(replyText, nextIndex, verified.items);
  const preConflictItems = [...verified.items, ...newVagueItems];
  const newConflictItems = contradictionsToAuditItems(
    detectContradictions(updatedMessages),
    preConflictItems
  );
  const finalAuditItems = verifyAuditItems(updatedMessages, [
    ...preConflictItems, ...newConflictItems,
  ]).items;

  const resolvedSet = new Set(resolvedItemIds);
  const confirmedCategories = new Set(
    finalAuditItems
      .filter((i) => !i.dismissed && i.status === "confirmed")
      .map((i) => i.category)
  );
  const openCategories = new Set(
    finalAuditItems
      .filter((i) => !i.dismissed && i.status !== "confirmed")
      .map((i) => i.category)
  );

  let unblockedChecklistCount = 0;
  const updatedChecklist = currentState.checklist.map((chk) => {
    const remainingBlockers = chk.blockedByAuditItemIds.filter((id) => {
      if (resolvedSet.has(id)) return false;
      const target = finalAuditItems.find((a) => a.id === id);
      return target && !target.dismissed && target.status !== "confirmed";
    });

    const canUnblock =
      chk.blocked &&
      remainingBlockers.length === 0 &&
      (confirmedCategories.has(chk.category) || !openCategories.has(chk.category));

    const stillBlocked =
      remainingBlockers.length > 0 || (chk.blocked && !canUnblock);

    if (chk.blocked && !stillBlocked) {
      unblockedChecklistCount += 1;
    }

    return {
      ...chk,
      blocked: stillBlocked,
      blockedByAuditItemIds: remainingBlockers,
      blockedReason: stillBlocked ? chk.blockedReason : null,
      provenance:
        !stillBlocked && chk.provenance === "to_be_confirmed"
          ? ("client_quoted" as const)
          : chk.provenance,
    };
  });

  const confirmedByCategory = new Map<RequirementCategory, string[]>();
  for (const item of finalAuditItems) {
    if (item.status === "confirmed" && !item.dismissed) {
      const list = confirmedByCategory.get(item.category) ?? [];
      list.push(item.detail);
      confirmedByCategory.set(item.category, list);
    }
  }

  const updatedBriefSummary: BriefSummary = {
    projectTitle: currentState.briefSummary.projectTitle,
    deliverables:
      confirmedByCategory.get("deliverables")?.join("; ") ||
      currentState.briefSummary.deliverables ||
      TO_BE_CONFIRMED,
    features:
      confirmedByCategory.get("features")?.join("; ") ||
      currentState.briefSummary.features ||
      TO_BE_CONFIRMED,
    constraints:
      confirmedByCategory.get("constraints")?.join("; ") ||
      currentState.briefSummary.constraints ||
      TO_BE_CONFIRMED,
    timeline:
      confirmedByCategory.get("timeline")?.join("; ") ||
      currentState.briefSummary.timeline ||
      TO_BE_CONFIRMED,
    responsibilities:
      confirmedByCategory.get("responsibilities")?.join("; ") ||
      currentState.briefSummary.responsibilities ||
      TO_BE_CONFIRMED,
    definitionOfDone:
      confirmedByCategory.get("definition_of_done")?.join("; ") ||
      currentState.briefSummary.definitionOfDone ||
      TO_BE_CONFIRMED,
  };

  const stillUnresolvedCount = finalAuditItems.filter(
    (i) => !i.dismissed && (i.status === "unclear" || i.status === "missing")
  ).length;

  const newItemIds = [
    ...newScopeCandidates.map((i) => i.id),
    ...newVagueItems.map((i) => i.id),
    ...newConflictItems.map((i) => i.id),
  ];
  const summaryParts = [
    `${resolvedItemIds.length} gap${resolvedItemIds.length === 1 ? "" : "s"} resolved with verified quotes`,
  ];
  if (newScopeCandidates.length > 0) {
    summaryParts.push(
      `${newScopeCandidates.length} new scope item${newScopeCandidates.length === 1 ? "" : "s"} detected`
    );
  }
  if (newVagueItems.length > 0) {
    summaryParts.push(
      `${newVagueItems.length} new vague term${newVagueItems.length === 1 ? "" : "s"} flagged`
    );
  }
  if (unblockedChecklistCount > 0) {
    summaryParts.push(
      `${unblockedChecklistCount} task${unblockedChecklistCount === 1 ? "" : "s"} unblocked`
    );
  }

  const updatedState: BriefState = {
    ...currentState,
    updatedAt: now,
    messages: updatedMessages,
    auditItems: finalAuditItems,
    briefSummary: updatedBriefSummary,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(finalAuditItems),
  };

  return {
    updatedState,
    reconciliationSummary: {
      resolvedCount: resolvedItemIds.length,
      resolvedItemIds,
      newlyFlaggedVagueCount: newVagueItems.length,
      newItemIds,
      unblockedChecklistCount,
      stillUnresolvedCount,
      message: summaryParts.join(" • "),
    },
  };
}
