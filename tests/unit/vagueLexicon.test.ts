import { describe, expect, it } from "vitest";
import type { AuditItem } from "@/lib/core/schemas";
import { scanVagueTerms, VAGUE_LEXICON } from "@/lib/core/vagueLexicon";

describe("Vague Lexicon Scanner (src/lib/vagueLexicon.ts)", () => {
  it("defines all 15 curated subjective/unquantified trap terms with quickOptions", () => {
    const keys = VAGUE_LEXICON.map((entry) => entry.termKey);
    const expectedKeys = [
      "modern",
      "simple",
      "clean",
      "quickly",
      "asap",
      "fast",
      "soon",
      "user-friendly",
      "professional",
      "etc",
      "similar to",
      "nice",
      "good-looking",
      "lightweight",
      "tight",
    ];

    expect(VAGUE_LEXICON.length).toBeGreaterThanOrEqual(15);
    for (const key of expectedKeys) {
      expect(keys).toContain(key);
    }

    for (const entry of VAGUE_LEXICON) {
      expect(entry.clarifyingQuestion.trim().length).toBeGreaterThan(0);
      expect(entry.riskRationale.trim().length).toBeGreaterThan(0);
      expect(entry.quickOptions.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("achieves 100% catch rate on all 15 trap words with exact rawText [start, end] offsets", () => {
    const rawText =
      "We need a modern, simple, clean site quickly and ASAP. Make it fast, launch soon, keep it user-friendly and professional with blog, FAQ, etc. Style it similar to Notion, make it nice and good-looking, stay lightweight on a tight timeline.";

    const detected = scanVagueTerms(rawText, 0, []);
    expect(detected).toHaveLength(15);

    for (const item of detected) {
      expect(item.status).toBe("unclear");
      expect(item.provenance).toBe("to_be_confirmed");
      expect(item.clarifyingQuestion).toBeTruthy();
      expect(item.quickOptions.length).toBeGreaterThan(0);
      expect(item.quoteSpan).not.toBeNull();
      expect(item.quoteSpan!.verified).toBe(true);
      expect(item.quoteSpan!.messageIndex).toBe(0);
      expect(
        rawText.slice(item.quoteSpan!.start, item.quoteSpan!.end)
      ).toBe(item.quoteSpan!.quote);
    }
  });

  it("handles case-insensitivity, space/hyphen variants, and word boundaries accurately", () => {
    const variantsText =
      "Looking for a User Friendly and good looking redesign Similar   To Linear, launched asap.";
    const detected = scanVagueTerms(variantsText, 2, []);
    const quotes = detected.map((d) => d.quoteSpan?.quote);

    expect(quotes).toContain("User Friendly");
    expect(quotes).toContain("good looking");
    expect(quotes).toContain("Similar   To");
    expect(quotes).toContain("asap");
    expect(detected.every((d) => d.quoteSpan?.messageIndex === 2)).toBe(true);

    const nonTrapText =
      "We want to modernize cleanliness and offer the fastest, nicest workflow.";
    const falsePositives = scanVagueTerms(nonTrapText, 0, []);
    expect(falsePositives).toHaveLength(0);
  });

  it("deduplicates against existing items on the same messageIndex without suppressing new messages", () => {
    const msg0Text = "Build a modern bakery site ASAP.";
    const existingItem: AuditItem = {
      id: "gemini-1",
      category: "constraints",
      title: "Modern Design",
      detail: "Client wants a modern design",
      status: "unclear",
      provenance: "to_be_confirmed",
      riskLevel: "medium",
      riskRationale: "Subjective style term.",
      quoteSpan: {
        messageIndex: 0,
        quote: "modern bakery site",
        start: 8,
        end: 26,
        verified: true,
      },
      clarifyingQuestion: "Which style references?",
      quickOptions: ["Minimalist"],
      freelancerNote: null,
      dismissed: false,
    };

    const msg0New = scanVagueTerms(msg0Text, 0, [existingItem]);
    expect(msg0New).toHaveLength(1);
    expect(msg0New[0].quoteSpan?.quote).toBe("ASAP");

    // On messageIndex 1, "modern" is in a different message so it should still be flagged
    const msg1Text = "Actually keep the footer modern too.";
    const msg1New = scanVagueTerms(msg1Text, 1, [existingItem]);
    expect(msg1New).toHaveLength(1);
    expect(msg1New[0].quoteSpan?.messageIndex).toBe(1);
    expect(msg1New[0].quoteSpan?.quote).toBe("modern");
  });

  it("catches subjective phrases (beautiful, happy, some buttons) and misspelled traps (sooon, s00n, beautifull) without false positives", () => {
    const rawText =
      "Make a very beautifull website sooon and s00n that makes us happy with 25 blue tokens and some buttons.";
    const detected = scanVagueTerms(rawText, 0, []);
    const quotes = detected.map((d) => d.quoteSpan?.quote);

    expect(quotes).toContain("beautifull");
    expect(quotes).toContain("sooon");
    expect(quotes).toContain("makes us happy");
    expect(quotes).toContain("some buttons");
    for (const item of detected) {
      expect(item.quoteSpan!.verified).toBe(true);
      expect(
        rawText.slice(item.quoteSpan!.start, item.quoteSpan!.end)
      ).toBe(item.quoteSpan!.quote);
    }

    // Real word "son" or "quick one" should NOT trigger false positives
    const benignText = "Quick question for my son about 25 blue tokens.";
    expect(scanVagueTerms(benignText, 0, [])).toHaveLength(0);
  });
});
