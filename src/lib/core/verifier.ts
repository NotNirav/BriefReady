import type { AuditItem, ClientMessage, QuoteSpan } from "./schemas";

export const AUTO_DEMOTION_RATIONALE =
  "[Auto-demoted: Verbatim quote could not be verified in the client's messages and requires direct confirmation.]";

export interface VerifiedSpanResult {
  verified: boolean;
  quote: string;
  start: number;
  end: number;
  matchType: "exact" | "normalized" | "none";
}

export interface VerificationResult {
  items: AuditItem[];
  demotedCount: number;
  demotedItemIds: string[];
  unverifiedQuoteCount: number;
  unverifiedItems: Array<{ id: string; title: string; attemptedQuote: string }>;
}

interface NormalizedTextMap {
  normalized: string;
  origStartMap: number[];
  origEndMap: number[];
}

function normalizeChar(ch: string): string {
  if (ch === "\u201c" || ch === "\u201d" || ch === "\u201e" || ch === "\u201f") {
    return '"';
  }
  if (ch === "\u2018" || ch === "\u2019" || ch === "\u201a" || ch === "\u201b") {
    return "'";
  }
  if (ch === "\u2013" || ch === "\u2014" || ch === "\u2212") {
    return "-";
  }
  if (ch === "\u2026") {
    return "...";
  }
  if (ch === "\u00a0" || /\s/.test(ch)) {
    return " ";
  }
  return ch;
}

function buildNormalizedTextMap(rawText: string): NormalizedTextMap {
  const chars: string[] = [];
  const origStartMap: number[] = [];
  const origEndMap: number[] = [];

  let i = 0;
  let lastWasSpace = false;

  while (i < rawText.length) {
    const codeUnit = rawText[i];
    const mapped = normalizeChar(codeUnit);

    if (mapped === " ") {
      if (!lastWasSpace) {
        chars.push(" ");
        origStartMap.push(i);
        origEndMap.push(i + 1);
        lastWasSpace = true;
      } else if (origEndMap.length > 0) {
        origEndMap[origEndMap.length - 1] = i + 1;
      }
      i += 1;
      continue;
    }

    lastWasSpace = false;
    for (let k = 0; k < mapped.length; k++) {
      chars.push(mapped[k]);
      origStartMap.push(i);
      origEndMap.push(i + 1);
    }
    i += 1;
  }

  return {
    normalized: chars.join(""),
    origStartMap,
    origEndMap,
  };
}

function normalizeQueryString(quote: string): string {
  let out = "";
  let lastWasSpace = false;
  for (let i = 0; i < quote.length; i++) {
    const mapped = normalizeChar(quote[i]);
    if (mapped === " ") {
      if (!lastWasSpace) {
        out += " ";
        lastWasSpace = true;
      }
    } else {
      lastWasSpace = false;
      out += mapped;
    }
  }
  return out.trim();
}

function findClosestIndex(
  haystack: string,
  needle: string,
  preferredStart?: number
): number {
  const firstIdx = haystack.indexOf(needle);
  if (firstIdx === -1 || preferredStart === undefined) {
    return firstIdx;
  }

  let bestIdx = firstIdx;
  let bestDist = Math.abs(firstIdx - preferredStart);
  let searchFrom = firstIdx + 1;

  while (searchFrom < haystack.length) {
    const nextIdx = haystack.indexOf(needle, searchFrom);
    if (nextIdx === -1) break;
    const dist = Math.abs(nextIdx - preferredStart);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = nextIdx;
    }
    searchFrom = nextIdx + 1;
  }

  return bestIdx;
}

function stripOuterWrappingQuotes(text: string): string {
  const trimmed = text.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Verifies that `quote` exists verbatim (or via punctuation/whitespace-normalized
 * mapping) inside `rawText` and returns exact `[start, end)` character offsets
 * into `rawText` so `rawText.slice(start, end) === result.quote`.
 */
export function findVerifiedSpan(
  rawText: string,
  quote: string,
  preferredStart?: number
): VerifiedSpanResult {
  if (!rawText || !quote?.trim()) {
    return { verified: false, quote: "", start: -1, end: -1, matchType: "none" };
  }

  const candidates = Array.from(
    new Set(
      [quote, quote.trim(), stripOuterWrappingQuotes(quote)].filter(
        (candidate) => candidate.length > 0
      )
    )
  );

  // Pass 1: exact substring match
  for (const candidate of candidates) {
    const idx = findClosestIndex(rawText, candidate, preferredStart);
    if (idx !== -1) {
      const end = idx + candidate.length;
      return {
        verified: true,
        quote: rawText.slice(idx, end),
        start: idx,
        end,
        matchType: "exact",
      };
    }
  }

  // Pass 2: normalized match mapped back to exact original offsets
  const map = buildNormalizedTextMap(rawText);
  const normalizedLower = map.normalized.toLowerCase();

  for (const candidate of candidates) {
    const normQuery = normalizeQueryString(candidate);
    if (!normQuery) continue;

    // 2a: case-sensitive normalized match
    let normIdx = map.normalized.indexOf(normQuery);
    if (normIdx !== -1) {
      const normEnd = normIdx + normQuery.length - 1;
      const origStart = map.origStartMap[normIdx];
      const origEnd = map.origEndMap[normEnd];
      if (origStart !== undefined && origEnd !== undefined && origEnd > origStart) {
        return {
          verified: true,
          quote: rawText.slice(origStart, origEnd),
          start: origStart,
          end: origEnd,
          matchType: "normalized",
        };
      }
    }

    // 2b: case-insensitive normalized match
    const normQueryLower = normQuery.toLowerCase();
    normIdx = normalizedLower.indexOf(normQueryLower);
    if (normIdx !== -1) {
      const normEnd = normIdx + normQueryLower.length - 1;
      const origStart = map.origStartMap[normIdx];
      const origEnd = map.origEndMap[normEnd];
      if (origStart !== undefined && origEnd !== undefined && origEnd > origStart) {
        return {
          verified: true,
          quote: rawText.slice(origStart, origEnd),
          start: origStart,
          end: origEnd,
          matchType: "normalized",
        };
      }
    }
  }

  return { verified: false, quote: "", start: -1, end: -1, matchType: "none" };
}

export function mediaLocation(
  message: ClientMessage,
  span: Pick<QuoteSpan, "start" | "end">
): QuoteSpan["mediaAnchor"] {
  const media = message.mediaMetadata;
  if (!media || media.kind === "text") return;
  const matches = media.anchors.filter(a => a.start < span.end && span.start < a.end);
  const first = matches[0];
  if (!first) return;
  if (media.kind === "audio") {
    return {
      audioStartSec: first.audioStartSec,
      audioEndSec: Math.max(...matches.map(a => a.audioEndSec!)),
    };
  }
  if (media.kind === "pdf") return { pageNumber: first.pageNumber };
  const start = Math.max(span.start, first.start);
  return { excerpt: message.rawText.slice(start, Math.min(span.end, first.end, start + 160)) };
}

function appendAutoDemotionRationale(existing: string): string {
  if (existing.includes(AUTO_DEMOTION_RATIONALE)) {
    return existing;
  }
  const trimmed = existing.trim();
  return trimmed ? `${trimmed} ${AUTO_DEMOTION_RATIONALE}` : AUTO_DEMOTION_RATIONALE;
}

/**
 * Pure deterministic anti-hallucination guardrail:
 * Verifies every `confirmed` and `unclear` item's quoteSpan against `messages`.
 * Any `confirmed` item without a verified verbatim quote is auto-demoted to
 * `unclear` with `provenance: "to_be_confirmed"` and `quoteSpan: null`.
 */
export function verifyAuditItems(
  messages: ClientMessage[],
  rawItems: AuditItem[],
  options?: { allowedMessageIndices?: number[] }
): VerificationResult {
  const allowedIndices = options?.allowedMessageIndices
    ? new Set(options.allowedMessageIndices)
    : null;

  let demotedCount = 0;
  const demotedItemIds: string[] = [];
  let unverifiedQuoteCount = 0;
  const unverifiedItems: Array<{
    id: string;
    title: string;
    attemptedQuote: string;
  }> = [];

  const items: AuditItem[] = rawItems.map((item) => {
    // Preserve freelancer-clarified items without demotion
    if (item.provenance === "freelancer_clarified") {
      return { ...item };
    }

    if (item.status === "missing") {
      return {
        ...item,
        provenance: "to_be_confirmed",
        detail: item.detail.trim() || "To be confirmed",
        quoteSpan: null,
      };
    }

    const attemptedSpan = item.quoteSpan;
    const targetMsg =
      attemptedSpan &&
      (!allowedIndices || allowedIndices.has(attemptedSpan.messageIndex))
        ? messages[attemptedSpan.messageIndex]
        : undefined;

    if (attemptedSpan && targetMsg) {
      const spanMatch = findVerifiedSpan(
        targetMsg.rawText,
        attemptedSpan.quote,
        attemptedSpan.start
      );

      if (spanMatch.verified) {
        const mediaAnchor = mediaLocation(targetMsg, spanMatch);
        const verifiedQuoteSpan: QuoteSpan = {
          ...(mediaAnchor && { mediaAnchor }),
          messageIndex: targetMsg.index,
          quote: spanMatch.quote,
          start: spanMatch.start,
          end: spanMatch.end,
          verified: true,
        };
        return {
          ...item,
          provenance:
            item.status === "confirmed" ? "client_quoted" : item.provenance,
          quoteSpan: verifiedQuoteSpan,
        };
      }
    }

    const attemptedQuote = attemptedSpan?.quote ?? "";
    unverifiedQuoteCount += 1;
    unverifiedItems.push({
      id: item.id,
      title: item.title,
      attemptedQuote,
    });

    if (item.status === "confirmed") {
      demotedCount += 1;
      demotedItemIds.push(item.id);
      return {
        ...item,
        status: "unclear",
        provenance: "to_be_confirmed",
        riskLevel: item.riskLevel === "low" ? "medium" : item.riskLevel,
        riskRationale: appendAutoDemotionRationale(item.riskRationale),
        quoteSpan: null,
        clarifyingQuestion:
          item.clarifyingQuestion?.trim() ||
          `Could you confirm the exact requirement for "${item.title}"?`,
      };
    }

    // Unclear item with unverified quote: clear invalid quoteSpan
    return {
      ...item,
      provenance: "to_be_confirmed",
      quoteSpan: null,
      clarifyingQuestion:
        item.clarifyingQuestion?.trim() ||
        `Could you clarify what you mean regarding "${item.title}"?`,
    };
  });

  return {
    items,
    demotedCount,
    demotedItemIds,
    unverifiedQuoteCount,
    unverifiedItems,
  };
}
