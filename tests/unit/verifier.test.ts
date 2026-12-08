import { describe, expect, it } from "vitest";
import type { AuditItem, ClientMessage } from "@/lib/core/schemas";
import {
  AUTO_DEMOTION_RATIONALE,
  findVerifiedSpan,
  verifyAuditItems,
} from "@/lib/core/verifier";

function makeAuditItem(overrides: Partial<AuditItem> = {}): AuditItem {
  return {
    id: "audit-1",
    category: "features",
    title: "Online Ordering",
    detail: "Online ordering flow",
    status: "confirmed",
    provenance: "client_quoted",
    riskLevel: "low",
    riskRationale: "Directly stated by client.",
    quoteSpan: {
      messageIndex: 0,
      quote: "online ordering",
      start: 0,
      end: 15,
      verified: false,
    },
    clarifyingQuestion: null,
    quickOptions: [],
    freelancerNote: null,
    dismissed: false,
    ...overrides,
  };
}

describe("Verifier — findVerifiedSpan", () => {
  it("returns matchType 'none' for empty inputs or nonexistent quotes", () => {
    expect(findVerifiedSpan("", "hello").verified).toBe(false);
    expect(findVerifiedSpan("hello", "").verified).toBe(false);

    const miss = findVerifiedSpan("Need a 4-page bakery site.", "$10,000 budget");
    expect(miss).toEqual({
      verified: false,
      quote: "",
      start: -1,
      end: -1,
      matchType: "none",
    });
  });

  it("finds exact substring matches and selects closest occurrence via preferredStart", () => {
    const rawText =
      "Phase 1 includes checkout; Phase 2 also improves checkout speed.";
    const first = findVerifiedSpan(rawText, "checkout");
    expect(first.verified).toBe(true);
    expect(first.matchType).toBe("exact");
    expect(first.start).toBe(rawText.indexOf("checkout"));
    expect(rawText.slice(first.start, first.end)).toBe("checkout");

    const secondStart = rawText.lastIndexOf("checkout");
    const closest = findVerifiedSpan(rawText, "checkout", secondStart - 2);
    expect(closest.verified).toBe(true);
    expect(closest.start).toBe(secondStart);
    expect(rawText.slice(closest.start, closest.end)).toBe("checkout");
  });

  it("strips outer wrapping quotes returned by LLMs", () => {
    const rawText = "We want Stripe checkout for local pickup only.";
    const match = findVerifiedSpan(rawText, '"Stripe checkout"');
    expect(match.verified).toBe(true);
    expect(match.matchType).toBe("exact");
    expect(match.quote).toBe("Stripe checkout");
    expect(rawText.slice(match.start, match.end)).toBe("Stripe checkout");
  });

  it("normalizes smart quotes, whitespace/newlines, em-dash, ellipsis, and casing back to exact offsets", () => {
    const rawText =
      "Client wrote:\n\u201cLaunch\u00a0by   July 15 \u2014 no delays\u2026\u201d for Q3 demo.";
    const query = '"launch by july 15 - no delays..."';

    const match = findVerifiedSpan(rawText, query);
    expect(match.verified).toBe(true);
    expect(match.matchType).toBe("normalized");
    expect(rawText.slice(match.start, match.end)).toBe(match.quote);
    expect(match.quote).toContain("\u201cLaunch");
    expect(match.quote).toContain("delays\u2026\u201d");
  });
});

describe("Verifier — verifyAuditItems & Auto-Demotion Guardrail", () => {
  const messages: ClientMessage[] = [
    {
      id: "msg-0",
      index: 0,
      label: "Initial Request",
      rawText: "Need a bakery website with online ordering and contact form.",
      timestamp: "2026-06-01T10:00:00.000Z",
    },
    {
      id: "msg-1",
      index: 1,
      label: "Client Reply #1",
      rawText: "We need 4 pages and Stripe checkout by June 20.",
      timestamp: "2026-06-01T11:00:00.000Z",
    },
  ];

  it("CRITICAL: auto-demotes hallucinated confirmed quotes so they never remain confirmed + client_quoted", () => {
    const hallucinated = makeAuditItem({
      id: "hallucinated-1",
      category: "constraints",
      title: "Fixed Budget",
      detail: "$5,000 fixed budget",
      status: "confirmed",
      provenance: "client_quoted",
      riskLevel: "low",
      riskRationale: "Client stated budget.",
      quoteSpan: {
        messageIndex: 0,
        quote: "Our budget is $5,000 fixed",
        start: 0,
        end: 26,
        verified: true,
      },
      clarifyingQuestion: null,
    });

    const result = verifyAuditItems(messages, [hallucinated]);

    expect(result.demotedCount).toBe(1);
    expect(result.demotedItemIds).toEqual(["hallucinated-1"]);
    expect(result.unverifiedQuoteCount).toBe(1);
    expect(result.unverifiedItems[0].attemptedQuote).toBe(
      "Our budget is $5,000 fixed"
    );

    const item = result.items[0];
    expect(item.status).toBe("unclear");
    expect(item.provenance).toBe("to_be_confirmed");
    expect(item.quoteSpan).toBeNull();
    expect(item.riskLevel).toBe("medium");
    expect(item.riskRationale).toContain(AUTO_DEMOTION_RATIONALE);
    expect(item.clarifyingQuestion).toBeTruthy();
  });

  it("verifies multi-message spans and demotes items referencing disallowed messageIndex", () => {
    const validReplyItem = makeAuditItem({
      id: "reply-ok",
      category: "timeline",
      title: "Launch Target",
      detail: "June 20",
      quoteSpan: {
        messageIndex: 1,
        quote: "June 20",
        start: 0,
        end: 7,
        verified: false,
      },
    });

    const staleIndexItem = makeAuditItem({
      id: "reply-stale",
      category: "features",
      title: "Contact Form",
      detail: "contact form",
      quoteSpan: {
        messageIndex: 0,
        quote: "contact form",
        start: 0,
        end: 12,
        verified: false,
      },
    });

    const result = verifyAuditItems(
      messages,
      [validReplyItem, staleIndexItem],
      { allowedMessageIndices: [1] }
    );

    expect(result.items[0].status).toBe("confirmed");
    expect(result.items[0].provenance).toBe("client_quoted");
    expect(result.items[0].quoteSpan?.verified).toBe(true);
    expect(result.items[0].quoteSpan?.messageIndex).toBe(1);
    expect(
      messages[1].rawText.slice(
        result.items[0].quoteSpan!.start,
        result.items[0].quoteSpan!.end
      )
    ).toBe("June 20");

    expect(result.items[1].status).toBe("unclear");
    expect(result.items[1].provenance).toBe("to_be_confirmed");
    expect(result.items[1].quoteSpan).toBeNull();
    expect(result.demotedCount).toBe(1);
  });

  it("preserves freelancer_clarified items and enforces clean missing/unclear states", () => {
    const freelancerClarified = makeAuditItem({
      id: "clarified-1",
      status: "confirmed",
      provenance: "freelancer_clarified",
      quoteSpan: null,
      detail: "Confirmed in kickoff call: 2 revision rounds.",
      freelancerNote: "Agreed on call",
    });

    const missingBlank = makeAuditItem({
      id: "missing-1",
      status: "missing",
      provenance: "client_quoted",
      detail: "   ",
      quoteSpan: {
        messageIndex: 0,
        quote: "bakery",
        start: 0,
        end: 6,
        verified: true,
      },
      clarifyingQuestion: "What is the hosting platform?",
    });

    const unclearBadQuote = makeAuditItem({
      id: "unclear-1",
      status: "unclear",
      provenance: "client_quoted",
      detail: "Vague performance target",
      quoteSpan: {
        messageIndex: 0,
        quote: "nonexistent phrase",
        start: 0,
        end: 18,
        verified: true,
      },
      clarifyingQuestion: null,
    });

    const result = verifyAuditItems(messages, [
      freelancerClarified,
      missingBlank,
      unclearBadQuote,
    ]);

    expect(result.demotedCount).toBe(0);
    expect(result.items[0]).toEqual(freelancerClarified);

    expect(result.items[1].provenance).toBe("to_be_confirmed");
    expect(result.items[1].detail).toBe("To be confirmed");
    expect(result.items[1].quoteSpan).toBeNull();

    expect(result.items[2].status).toBe("unclear");
    expect(result.items[2].provenance).toBe("to_be_confirmed");
    expect(result.items[2].quoteSpan).toBeNull();
    expect(result.items[2].clarifyingQuestion).toBeTruthy();
  });
});
