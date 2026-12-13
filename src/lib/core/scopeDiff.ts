import { detectContradictions } from "./contradictions";
import {
  buildDeterministicEstimates,
  DEFAULT_ESTIMATE_CONFIG,
  estimateEffortFromText,
} from "./estimator";
import type {
  AuditItem,
  BaselineSnapshot,
  BriefState,
  ChangeOrderDraft,
  ScopeDiffItem,
} from "./schemas";

/**
 * Captures an immutable baseline snapshot of confirmed scope, brief summary,
 * and freelancer-estimated effort/costs prior to subsequent client changes.
 */
export function createBaselineSnapshot(state: BriefState): BaselineSnapshot {
  const config = state.estimateConfig ?? DEFAULT_ESTIMATE_CONFIG;
  const estimateSummary = buildDeterministicEstimates(
    state.auditItems,
    state.checklist,
    state.domain,
    config,
    state.estimateItems ?? []
  );

  const activeItems = state.auditItems.filter((item) => !item.dismissed);
  const confirmedAuditItemIds = activeItems
    .filter((item) => item.status === "confirmed")
    .map((item) => item.id);

  const maxMessageIndex = state.messages.reduce(
    (max, msg) => (msg.index > max ? msg.index : max),
    0
  );

  return {
    id: `baseline_${Date.now()}`,
    lockedAt: new Date().toISOString(),
    maxMessageIndex,
    briefSummary: { ...state.briefSummary },
    confirmedAuditItemIds,
    auditItemsSnapshot: activeItems.map((item) => ({
      id: item.id,
      title: item.title,
      detail: item.detail,
      category: item.category,
      status: item.status,
      provenance: item.provenance,
      quoteSpan: item.quoteSpan ? { ...item.quoteSpan } : null,
    })),
    estimateConfig: { ...config },
    estimateItems: estimateSummary.items.map((item) => ({ ...item })),
    totalMinHours: estimateSummary.totalMinHours,
    totalMaxHours: estimateSummary.totalMaxHours,
    totalMinCost: estimateSummary.totalMinCost,
    totalMaxCost: estimateSummary.totalMaxCost,
  };
}

function parseLeadingUnitQuantity(
  quote: string
): { value: number; unit: string } | null {
  const match = quote.match(
    /\b(\d{1,4})\s+(pages?|screens?|emails?|tiers?|revisions?)\b/i
  );
  if (!match) return null;
  return {
    value: Number(match[1]),
    unit: match[2].toLowerCase().replace(/s$/, ""),
  };
}

function parseCurrencyValue(quote: string): number | null {
  const match = quote.match(/\$\s?(\d[\d,]*)(?:\.\d{1,2})?/);
  if (!match) return null;
  const num = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(num) ? num : null;
}

function buildTimelineImpactSummary(
  changes: ScopeDiffItem[],
  totalDeltaMinHours: number,
  totalDeltaMaxHours: number
): string {
  const dateShifts = changes.filter((c) => c.kind === "timeline_shift");
  const parts: string[] = [];

  if (dateShifts.length > 0) {
    parts.push(
      dateShifts
        .map((d) => `${d.baselineText} → ${d.newRequestText}`)
        .join("; ")
    );
  }

  if (totalDeltaMaxHours > 0) {
    const minDays = Math.max(1, Math.ceil(totalDeltaMinHours / 6));
    const maxDays = Math.max(minDays, Math.ceil(totalDeltaMaxHours / 6));
    const dayRange = minDays === maxDays ? `${minDays}` : `${minDays}–${maxDays}`;
    parts.push(
      `+${dayRange} working day${maxDays === 1 ? "" : "s"} estimated effort`
    );
  }

  return parts.length > 0
    ? parts.join(" • ")
    : "No calendar or effort impact detected.";
}

/**
 * Compares a locked `BaselineSnapshot` against the current `BriefState` after
 * follow-up client replies. Returns a quote-backed `ChangeOrderDraft` when
 * net-new scope, quantity expansions, or timeline/budget shifts exist.
 */
export function computeScopeDiff(
  baseline: BaselineSnapshot,
  currentState: BriefState
): ChangeOrderDraft | null {
  const latestMessageIndex = currentState.messages.reduce(
    (max, msg) => (msg.index > max ? msg.index : max),
    0
  );

  if (latestMessageIndex <= baseline.maxMessageIndex) {
    return null;
  }

  const rate = Math.max(
    0,
    (currentState.estimateConfig ?? baseline.estimateConfig).hourlyRate
  );
  const changes: ScopeDiffItem[] = [];
  const seenKeys = new Set<string>();

  const getMessageLabel = (idx: number): string =>
    currentState.messages[idx]?.label ?? `Client Reply #${idx}`;

  // 1. Cross-message contradictions & numeric/date reversals occurring after baseline
  const contradictions = detectContradictions(currentState.messages);
  for (const flag of contradictions) {
    if (flag.spanB.messageIndex <= baseline.maxMessageIndex) {
      continue;
    }

    if (flag.kind === "cross_message_reversal") {
      const unitA = parseLeadingUnitQuantity(flag.spanA.quote);
      const unitB = parseLeadingUnitQuantity(flag.spanB.quote);
      if (unitA && unitB && unitA.unit === unitB.unit) {
        const deltaCount = unitB.value - unitA.value;
        let deltaMinHours = 0;
        let deltaMaxHours = 0;

        if (deltaCount > 0) {
          const heuristic = estimateEffortFromText(
            `${deltaCount} ${unitB.unit}`,
            "deliverables",
            currentState.domain
          );
          deltaMinHours = heuristic?.minHours ?? deltaCount * 2;
          deltaMaxHours = heuristic?.maxHours ?? deltaCount * 3;
        }

        const key = `qty:${unitB.unit}:${flag.spanB.messageIndex}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          changes.push({
            id: `diff-${flag.id}`,
            kind: "expanded_quantity",
            title:
              deltaCount > 0
                ? `Expanded ${unitB.unit} count (+${deltaCount} ${unitB.unit}${deltaCount === 1 ? "" : "s"})`
                : `Changed ${unitB.unit} count`,
            baselineText: flag.spanA.quote,
            newRequestText: flag.spanB.quote,
            deltaMinHours,
            deltaMaxHours,
            deltaMinCost: Math.round(deltaMinHours * rate),
            deltaMaxCost: Math.round(deltaMaxHours * rate),
            triggerQuote: flag.spanB,
            triggerMessageLabel: getMessageLabel(flag.spanB.messageIndex),
            provenance: "freelancer_estimated",
          });
        }
        continue;
      }

      const moneyA = parseCurrencyValue(flag.spanA.quote);
      const moneyB = parseCurrencyValue(flag.spanB.quote);
      if (moneyA !== null && moneyB !== null) {
        const key = `budget:${flag.spanB.messageIndex}:${flag.spanB.start}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          changes.push({
            id: `diff-${flag.id}`,
            kind: "budget_shift",
            title: "Updated Budget / Pricing Expectation",
            baselineText: flag.spanA.quote,
            newRequestText: flag.spanB.quote,
            deltaMinHours: 0,
            deltaMaxHours: 0,
            deltaMinCost: 0,
            deltaMaxCost: 0,
            triggerQuote: flag.spanB,
            triggerMessageLabel: getMessageLabel(flag.spanB.messageIndex),
            provenance: "freelancer_estimated",
          });
        }
        continue;
      }
    }

    if (
      flag.kind === "conflicting_dates" ||
      flag.kind === "urgency_scope_tension"
    ) {
      const key = `timeline:${flag.spanB.messageIndex}:${flag.spanB.start}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        changes.push({
          id: `diff-${flag.id}`,
          kind: "timeline_shift",
          title: flag.title,
          baselineText: flag.spanA.quote,
          newRequestText: flag.spanB.quote,
          deltaMinHours: 0,
          deltaMaxHours: 0,
          deltaMinCost: 0,
          deltaMaxCost: 0,
          triggerQuote: flag.spanB,
          triggerMessageLabel: getMessageLabel(flag.spanB.messageIndex),
          provenance: "freelancer_estimated",
        });
      }
    }
  }

  // 2. Net-new audit items or post-baseline modifications to confirmed baseline items
  const baselineById = new Map(
    baseline.auditItemsSnapshot.map((item) => [item.id, item])
  );

  const activeAuditItems = currentState.auditItems.filter(
    (item) => !item.dismissed
  );

  for (const item of activeAuditItems) {
    if (item.id.startsWith("conflict-")) continue;
    const span = item.quoteSpan;
    if (!span || !span.verified || span.messageIndex <= baseline.maxMessageIndex) {
      continue;
    }

    const baselineMatch = baselineById.get(item.id);
    const isNetNewItem = !baselineMatch;
    const isModifiedConfirmedBaseline =
      baselineMatch !== undefined &&
      baselineMatch.status === "confirmed" &&
      baselineMatch.detail.trim() !== item.detail.trim();

    if (!isNetNewItem && !isModifiedConfirmedBaseline) {
      continue;
    }

    // Skip if already represented by a quantity/timeline contradiction with the same quote
    const alreadyCoveredByContradiction = changes.some(
      (c) =>
        c.triggerQuote?.messageIndex === span.messageIndex &&
        (c.triggerQuote.quote.toLowerCase() === span.quote.toLowerCase() ||
          span.quote.toLowerCase().includes(c.newRequestText.toLowerCase()))
    );
    if (alreadyCoveredByContradiction) {
      continue;
    }

    const kind = determineDiffKind(item);
    let deltaMinHours = 0;
    let deltaMaxHours = 0;

    if (kind === "added_scope" || kind === "expanded_quantity" || kind === "modified_constraint") {
      const heuristic = estimateEffortFromText(
        `${item.title}. ${item.detail}`,
        item.category,
        currentState.domain
      );
      if (heuristic) {
        deltaMinHours = heuristic.minHours;
        deltaMaxHours = heuristic.maxHours;
      }
    }

    const key = `item:${item.id}:${span.messageIndex}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    changes.push({
      id: `diff-item-${item.id}-${span.messageIndex}`,
      kind,
      title: isNetNewItem ? `Added: ${item.title}` : `Modified: ${item.title}`,
      baselineText: baselineMatch
        ? baselineMatch.detail
        : "Not included in locked baseline",
      newRequestText: item.detail,
      deltaMinHours,
      deltaMaxHours,
      deltaMinCost: Math.round(deltaMinHours * rate),
      deltaMaxCost: Math.round(deltaMaxHours * rate),
      triggerQuote: span,
      triggerMessageLabel: getMessageLabel(span.messageIndex),
      provenance: "freelancer_estimated",
    });
  }

  if (changes.length === 0) {
    return null;
  }

  const totalDeltaMinHours =
    Math.round(changes.reduce((sum, c) => sum + c.deltaMinHours, 0) * 10) / 10;
  const totalDeltaMaxHours =
    Math.round(changes.reduce((sum, c) => sum + c.deltaMaxHours, 0) * 10) / 10;
  const totalDeltaMinCost = changes.reduce((sum, c) => sum + c.deltaMinCost, 0);
  const totalDeltaMaxCost = changes.reduce((sum, c) => sum + c.deltaMaxCost, 0);

  const latestMsg =
    currentState.messages.find((m) => m.index === latestMessageIndex) ??
    currentState.messages[currentState.messages.length - 1];

  return {
    id: `co-${baseline.id}-msg-${latestMessageIndex}`,
    baselineId: baseline.id,
    createdAt: new Date().toISOString(),
    triggeredByMessageIndex: latestMessageIndex,
    triggeredByMessageLabel: latestMsg?.label ?? `Client Reply #${latestMessageIndex}`,
    changes,
    totalDeltaMinHours,
    totalDeltaMaxHours,
    totalDeltaMinCost,
    totalDeltaMaxCost,
    timelineImpactSummary: buildTimelineImpactSummary(
      changes,
      totalDeltaMinHours,
      totalDeltaMaxHours
    ),
    dismissed: false,
  };
}

function determineDiffKind(item: AuditItem): ScopeDiffItem["kind"] {
  const combined = `${item.title} ${item.detail}`;
  if (item.category === "timeline") {
    return "timeline_shift";
  }
  if (
    item.category === "constraints" &&
    /(?:\$\s*\d|budget|cap|pricing)/i.test(combined)
  ) {
    return "budget_shift";
  }
  if (item.category === "constraints") {
    return "modified_constraint";
  }
  return "added_scope";
}
