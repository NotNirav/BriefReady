import type {
  AuditItem,
  ClientMessage,
  QuoteSpan,
  RequirementCategory,
} from "./schemas";
import { findVerifiedSpan } from "./verifier";

export type ContradictionKind =
  | "conflicting_dates"
  | "budget_scope_tension"
  | "urgency_scope_tension"
  | "cross_message_reversal";

export interface ContradictionFlag {
  id: string;
  kind: ContradictionKind;
  title: string;
  summary: string;
  riskLevel: "high" | "medium";
  category: RequirementCategory;
  clarifyingQuestion: string;
  quickOptions: string[];
  spanA: QuoteSpan;
  spanB: QuoteSpan;
}

interface MatchedPhrase {
  messageIndex: number;
  span: QuoteSpan;
  normalizedKey: string;
}

const DATE_PATTERNS: RegExp[] = [
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,\s*\d{4})?\b/gi,
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?\b/gi,
  /\bnext\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)\b/gi,
  /\bthis\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week)\b/gi,
  /\btomorrow\b/gi,
  /\bQ[1-4](?:\s+\d{4})?\b/gi,
];

const REVERSAL_CUE_REGEX =
  /\b(?:actually|wait|instead|scratch that|changed?|move[d]?\s+to|rather|or\s+maybe)\b/i;

const LOW_BUDGET_PATTERN =
  /\b(?:tight\s+budget|budget\s+(?:is\s+)?tight|low\s+budget|minimal\s+budget|small\s+budget|cheap(?:est)?|shoestring)\b/gi;

const URGENCY_PATTERN =
  /\b(?:ASAP|urgent(?:ly)?|by\s+tomorrow|within\s+24\s+hours|this\s+week)\b/gi;

const COMPLEX_SCOPE_PATTERN =
  /\b(?:e-?commerce|online\s+ordering|stripe\s+checkout|checkout|user\s+accounts?|authentication|analytics\s+dashboard|dashboard|mobile\s+app|enterprise|custom\s+integrations?|cms|redesign)\b/gi;

const UNIT_COUNT_PATTERN =
  /\b(\d{1,4})\s+(pages?|screens?|emails?|tiers?|revisions?)\b/gi;

const CURRENCY_PATTERN = /\$\s?(\d[\d,]*)(?:\.\d{1,2})?\b/g;

function collectMatches(
  messages: ClientMessage[],
  patterns: RegExp[],
  normalizeFn: (raw: string) => string
): MatchedPhrase[] {
  const results: MatchedPhrase[] = [];
  const seenSpans = new Set<string>();

  for (const msg of messages) {
    for (const basePattern of patterns) {
      const regex = new RegExp(basePattern.source, basePattern.flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(msg.rawText)) !== null) {
        const raw = match[0];
        const verified = findVerifiedSpan(msg.rawText, raw, match.index);
        if (!verified.verified) continue;

        const spanKey = `${msg.index}:${verified.start}:${verified.end}`;
        if (seenSpans.has(spanKey)) continue;
        seenSpans.add(spanKey);

        results.push({
          messageIndex: msg.index,
          span: {
            messageIndex: msg.index,
            quote: verified.quote,
            start: verified.start,
            end: verified.end,
            verified: true,
          },
          normalizedKey: normalizeFn(verified.quote),
        });
      }
    }
  }

  return results;
}

/**
 * Deterministically detects timeline contradictions, budget/urgency vs. scope
 * tensions, and cross-message numeric reversals across the locked client message
 * thread. Every returned `spanA` and `spanB` is verbatim-verified.
 */
export function detectContradictions(
  messages: ClientMessage[]
): ContradictionFlag[] {
  if (messages.length === 0) return [];

  const flags: ContradictionFlag[] = [];
  const seenFlagIds = new Set<string>();

  const pushFlag = (flag: ContradictionFlag) => {
    if (seenFlagIds.has(flag.id)) return;
    seenFlagIds.add(flag.id);
    flags.push(flag);
  };

  // 1. Conflicting dates / deadlines
  const dateMatches = collectMatches(messages, DATE_PATTERNS, (raw) =>
    raw.toLowerCase().replace(/\s+/g, " ").trim()
  );

  if (dateMatches.length >= 2) {
    const first = dateMatches[0];
    const conflicting = dateMatches.find((candidate, idx) => {
      if (idx === 0) return false;
      if (candidate.normalizedKey === first.normalizedKey) return false;
      if (candidate.messageIndex !== first.messageIndex) return true;
      const msgText = messages[first.messageIndex]?.rawText ?? "";
      return REVERSAL_CUE_REGEX.test(msgText) || dateMatches.length >= 2;
    });

    if (conflicting) {
      const crossMessage = conflicting.messageIndex !== first.messageIndex;
      pushFlag({
        id: `dates-${first.span.messageIndex}-${first.span.start}-${conflicting.span.messageIndex}-${conflicting.span.start}`,
        kind: "conflicting_dates",
        title: crossMessage
          ? "Deadline Changed Across Messages"
          : "Conflicting Dates in Client Message",
        summary: `Found competing timeline references ("${first.span.quote}" vs. "${conflicting.span.quote}") that must be pinned to a single schedule.`,
        riskLevel: "high",
        category: "timeline",
        clarifyingQuestion: `You mentioned both "${first.span.quote}" and "${conflicting.span.quote}" — which exact calendar date is the committed deadline?`,
        quickOptions: [
          `Confirm "${conflicting.span.quote}" as final date`,
          `Confirm "${first.span.quote}" as final date`,
          "Phase 1 earlier, Phase 2 on later date",
        ],
        spanA: first.span,
        spanB: conflicting.span,
      });
    }
  }

  // 2. Budget vs. complex scope tension
  const budgetMatches = collectMatches(
    messages,
    [LOW_BUDGET_PATTERN],
    (raw) => raw.toLowerCase()
  );
  const scopeMatches = collectMatches(
    messages,
    [COMPLEX_SCOPE_PATTERN],
    (raw) => raw.toLowerCase()
  );

  if (budgetMatches.length > 0 && scopeMatches.length > 0) {
    const budget = budgetMatches[0];
    const scope = scopeMatches[0];
    pushFlag({
      id: `budget-scope-${budget.span.messageIndex}-${budget.span.start}-${scope.span.messageIndex}-${scope.span.start}`,
      kind: "budget_scope_tension",
      title: "Tight Budget vs. Complex Feature Scope",
      summary: `Client requested "${scope.span.quote}" while also flagging "${budget.span.quote}" — scope vs. cost trade-off is unresolved.`,
      riskLevel: "high",
      category: "constraints",
      clarifyingQuestion: `Since "${budget.span.quote}" is constrained while "${scope.span.quote}" adds build complexity, what is your target budget cap or MVP cut line?`,
      quickOptions: [
        "Share exact fixed budget range",
        `Defer "${scope.span.quote}" to Phase 2`,
        "Use off-the-shelf tool to fit budget",
      ],
      spanA: budget.span,
      spanB: scope.span,
    });
  }

  // 3. Rush urgency vs. complex scope tension
  const urgencyMatches = collectMatches(
    messages,
    [URGENCY_PATTERN],
    (raw) => raw.toLowerCase()
  );

  if (urgencyMatches.length > 0 && scopeMatches.length > 0) {
    const urgency = urgencyMatches[0];
    const scope = scopeMatches[0];
    pushFlag({
      id: `urgency-scope-${urgency.span.messageIndex}-${urgency.span.start}-${scope.span.messageIndex}-${scope.span.start}`,
      kind: "urgency_scope_tension",
      title: "Rush Timeline vs. Complex Scope",
      summary: `Client combined rush urgency ("${urgency.span.quote}") with "${scope.span.quote}", creating high schedule risk without a phased MVP cut.`,
      riskLevel: "high",
      category: "timeline",
      clarifyingQuestion: `Given "${urgency.span.quote}" urgency alongside "${scope.span.quote}", do you want an MVP first or a realistic calendar date for full scope?`,
      quickOptions: [
        "Launch core MVP first, add full flow in v2",
        "Keep full scope and lock realistic launch date",
        "Confirm rush fee / accelerated review cadence",
      ],
      spanA: urgency.span,
      spanB: scope.span,
    });
  }

  // 4. Cross-message numeric reversals (e.g., "4 pages" -> "8 pages" or "$500" -> "$1200")
  if (messages.length >= 2) {
    const unitFirstSeen = new Map<
      string,
      { value: string; span: QuoteSpan }
    >();

    for (const msg of messages) {
      const unitRe = new RegExp(
        UNIT_COUNT_PATTERN.source,
        UNIT_COUNT_PATTERN.flags
      );
      let m: RegExpExecArray | null;
      while ((m = unitRe.exec(msg.rawText)) !== null) {
        const value = m[1];
        const unit = m[2].toLowerCase().replace(/s$/, "");
        const verified = findVerifiedSpan(msg.rawText, m[0], m.index);
        if (!verified.verified) continue;
        const span: QuoteSpan = {
          messageIndex: msg.index,
          quote: verified.quote,
          start: verified.start,
          end: verified.end,
          verified: true,
        };
        const prev = unitFirstSeen.get(unit);
        if (!prev) {
          unitFirstSeen.set(unit, { value, span });
        } else if (prev.span.messageIndex !== msg.index && prev.value !== value) {
          pushFlag({
            id: `reversal-${unit}-${prev.span.messageIndex}-${msg.index}`,
            kind: "cross_message_reversal",
            title: `Cross-Message Quantity Change (${unit})`,
            summary: `Quantity changed from "${prev.span.quote}" in ${messages[prev.span.messageIndex]?.label ?? "earlier message"} to "${span.quote}" in ${msg.label}.`,
            riskLevel: "high",
            category: "deliverables",
            clarifyingQuestion: `Earlier you wrote "${prev.span.quote}" and later "${span.quote}" — should the final scope lock at ${value} ${unit}(s)?`,
            quickOptions: [
              `Confirm latest count (${span.quote})`,
              `Keep original count (${prev.span.quote})`,
            ],
            spanA: prev.span,
            spanB: span,
          });
        }
      }
    }

    let firstCurrency: { amount: string; span: QuoteSpan } | null = null;
    for (const msg of messages) {
      const currRe = new RegExp(CURRENCY_PATTERN.source, CURRENCY_PATTERN.flags);
      let m: RegExpExecArray | null;
      while ((m = currRe.exec(msg.rawText)) !== null) {
        const amount = m[1].replace(/,/g, "");
        const verified = findVerifiedSpan(msg.rawText, m[0], m.index);
        if (!verified.verified) continue;
        const span: QuoteSpan = {
          messageIndex: msg.index,
          quote: verified.quote,
          start: verified.start,
          end: verified.end,
          verified: true,
        };
        if (!firstCurrency) {
          firstCurrency = { amount, span };
        } else if (
          firstCurrency.span.messageIndex !== msg.index &&
          firstCurrency.amount !== amount
        ) {
          pushFlag({
            id: `reversal-budget-${firstCurrency.span.messageIndex}-${msg.index}`,
            kind: "cross_message_reversal",
            title: "Cross-Message Pricing / Budget Change",
            summary: `Amount changed from "${firstCurrency.span.quote}" to "${span.quote}" in ${msg.label}.`,
            riskLevel: "high",
            category: "constraints",
            clarifyingQuestion: `Earlier message noted "${firstCurrency.span.quote}" and ${msg.label} noted "${span.quote}" — which figure is authoritative?`,
            quickOptions: [
              `Use latest figure (${span.quote})`,
              `Keep earlier figure (${firstCurrency.span.quote})`,
            ],
            spanA: firstCurrency.span,
            spanB: span,
          });
        }
      }
    }
  }

  return flags;
}

/**
 * Converts detected contradictions into `unclear` AuditItems if not already
 * represented in `existingItems`.
 */
export function contradictionsToAuditItems(
  flags: ContradictionFlag[],
  existingItems: AuditItem[]
): AuditItem[] {
  const existingIds = new Set(existingItems.map((item) => item.id));
  const added: AuditItem[] = [];

  for (const flag of flags) {
    const id = `conflict-${flag.id}`;
    if (existingIds.has(id)) continue;
    existingIds.add(id);

    added.push({
      id,
      category: flag.category,
      title: flag.title,
      detail: flag.summary,
      status: "unclear",
      provenance: "to_be_confirmed",
      riskLevel: flag.riskLevel,
      riskRationale: flag.summary,
      quoteSpan: flag.spanB,
      clarifyingQuestion: flag.clarifyingQuestion,
      quickOptions: [...flag.quickOptions],
      freelancerNote: null,
      dismissed: false,
    });
  }

  return added;
}
