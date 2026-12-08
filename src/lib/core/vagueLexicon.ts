import type { AuditItem, RequirementCategory, RiskLevel } from "./schemas";

export interface VagueTermEntry {
  termKey: string;
  label: string;
  pattern: string;
  category: RequirementCategory;
  riskLevel: RiskLevel;
  riskRationale: string;
  clarifyingQuestion: string;
  quickOptions: string[];
}

export const VAGUE_LEXICON: VagueTermEntry[] = [
  {
    termKey: "modern",
    label: "Subjective Aesthetic ('modern')",
    pattern: "\\bmodern\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      '"Modern" is subjective and can trigger major visual rework without concrete style references.',
    clarifyingQuestion:
      'What specific visual style or 2–3 reference sites define "modern" for your brand?',
    quickOptions: [
      "Minimalist editorial (high whitespace)",
      "Bold high-contrast SaaS style",
      "Warm artisan / boutique aesthetic",
    ],
  },
  {
    termKey: "simple",
    label: "Unquantified Scope ('simple')",
    pattern: "\\bsimple\\b",
    category: "features",
    riskLevel: "medium",
    riskRationale:
      '"Simple" often hides assumptions about pages, workflows, or edge states that expand scope.',
    clarifyingQuestion:
      'Which exact pages, steps, or features are included vs. intentionally excluded to keep it "simple"?',
    quickOptions: [
      "Single landing page + 1 form",
      "3–5 static pages, no auth",
      "MVP core flow only",
    ],
  },
  {
    termKey: "clean",
    label: "Subjective Layout ('clean')",
    pattern: "\\bclean\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      '"Clean" means different things (minimalist vs. card-heavy) and needs layout or density constraints.',
    clarifyingQuestion:
      'When you say "clean", do you prefer sparse editorial whitespace or compact structured cards?',
    quickOptions: [
      "Generous whitespace, minimal text",
      "Structured grid with clear sections",
      "Match existing brand template",
    ],
  },
  {
    termKey: "quickly",
    label: "Unquantified Timeline ('quickly')",
    pattern: "\\bquickly\\b",
    category: "timeline",
    riskLevel: "high",
    riskRationale:
      '"Quickly" does not define a calendar deadline or milestone cadence, risking missed expectations.',
    clarifyingQuestion:
      'What exact target launch date and review turnaround time are you expecting for "quickly"?',
    quickOptions: [
      "Within 2 weeks from kickoff",
      "Within 30 days",
      "Specific fixed launch date",
    ],
  },
  {
    termKey: "asap",
    label: "Unquantified Urgency ('ASAP')",
    pattern: "\\bASAP\\b",
    category: "timeline",
    riskLevel: "high",
    riskRationale:
      '"ASAP" creates unspoken urgency and schedule conflict unless pinned to an exact date.',
    clarifyingQuestion:
      'What is the hard calendar deadline behind "ASAP", and can you review drafts within 24 hours?',
    quickOptions: [
      "Within 7 days (rush scope)",
      "Within 14 days",
      "By end of this month",
    ],
  },
  {
    termKey: "fast",
    label: "Unquantified Speed/Performance ('fast')",
    pattern: "\\bfast\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      '"Fast" could mean delivery speed or runtime page-load performance metrics.',
    clarifyingQuestion:
      'Does "fast" refer to turnaround time, or specific performance targets (e.g., Lighthouse 90+ / <2s load)?',
    quickOptions: [
      "Lighthouse Performance 90+",
      "Fast delivery (under 2 weeks)",
      "Both fast build and <2s load time",
    ],
  },
  {
    termKey: "soon",
    label: "Unquantified Milestone ('soon')",
    pattern: "\\bsoon\\b",
    category: "timeline",
    riskLevel: "high",
    riskRationale:
      '"Soon" leaves kickoff, first draft, and final delivery dates ambiguous.',
    clarifyingQuestion:
      'What specific calendar date do you need the first draft and final delivery by?',
    quickOptions: [
      "First draft within 1 week",
      "Final delivery within 3 weeks",
      "Before a scheduled demo/event date",
    ],
  },
  {
    termKey: "user-friendly",
    label: "Unmeasured Usability ('user-friendly')",
    pattern: "\\buser[-\\s]?friendly\\b",
    category: "definition_of_done",
    riskLevel: "medium",
    riskRationale:
      '"User-friendly" has no testable acceptance criteria unless linked to user tasks or WCAG accessibility.',
    clarifyingQuestion:
      'Which specific user tasks or accessibility standards (e.g., WCAG AA, mobile tap flow) define "user-friendly"?',
    quickOptions: [
      "WCAG AA contrast + keyboard navigation",
      "Mobile-first 3-step checkout/flow",
      "Usability test pass with 3 users",
    ],
  },
  {
    termKey: "professional",
    label: "Subjective Tone/Polish ('professional')",
    pattern: "\\bprofessional\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      '"Professional" varies widely across industries (corporate enterprise vs. friendly SaaS).',
    clarifyingQuestion:
      'Which brand voice, typography, or competitor benchmarks best represent "professional" to you?',
    quickOptions: [
      "Enterprise formal & authoritative",
      "Warm, modern B2B SaaS",
      "Follow existing brand guidelines",
    ],
  },
  {
    termKey: "etc",
    label: "Open-Ended Scope Trap ('etc.')",
    pattern: "\\betc\\.(?!\\w)|\\betc\\b",
    category: "features",
    riskLevel: "high",
    riskRationale:
      '"etc." is an unbounded scope wildcard that often leads to unpaid extra features later.',
    clarifyingQuestion:
      'You mentioned "etc." — can you list every remaining feature or item explicitly so nothing is assumed?',
    quickOptions: [
      "No additional features beyond those listed",
      "Add 1–2 specific items only",
      "Move extra items to Phase 2",
    ],
  },
  {
    termKey: "similar to",
    label: "Ambiguous Reference ('similar to')",
    pattern: "\\bsimilar\\s+to\\b",
    category: "features",
    riskLevel: "high",
    riskRationale:
      '"Similar to [brand]" leaves unclear whether you mean visual style, layout, or full feature parity.',
    clarifyingQuestion:
      'Which exact aspects of that reference (visual aesthetic, navigation layout, or specific functionality) should we adopt?',
    quickOptions: [
      "Visual tone & color/typography only",
      "Page layout structure only",
      "Specific checkout/UX workflow",
    ],
  },
  {
    termKey: "nice",
    label: "Unprioritized Aesthetic/Feature ('nice')",
    pattern: "\\bnice\\b",
    category: "features",
    riskLevel: "low",
    riskRationale:
      '"Nice" blurs whether a requested item is a must-have requirement or an optional bonus.',
    clarifyingQuestion:
      'Is this item a mandatory v1 deliverable or an optional nice-to-have if budget/time allows?',
    quickOptions: [
      "Must-have for v1",
      "Optional Phase 2 enhancement",
      "Skip for MVP",
    ],
  },
  {
    termKey: "good-looking",
    label: "Subjective Visual Goal ('good-looking')",
    pattern: "\\bgood[-\\s]?looking\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      '"Good-looking" cannot be reviewed objectively without style direction or brand tokens.',
    clarifyingQuestion:
      'Do you have existing colors, fonts, or 2 reference designs that illustrate what "good-looking" means here?',
    quickOptions: [
      "Provide brand kit + 2 inspiration links",
      "Freelancer proposes 2 style directions",
      "Use clean editorial typography",
    ],
  },
  {
    termKey: "lightweight",
    label: "Unquantified Architecture ('lightweight')",
    pattern: "\\blightweight\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      '"Lightweight" could refer to minimal dependencies, low hosting cost, or stripped-down features.',
    clarifyingQuestion:
      'By "lightweight", do you mean static/low-cost hosting, minimal features, or fast bundle performance?',
    quickOptions: [
      "Static site / minimal backend complexity",
      "Reduced v1 feature set",
      "Fast mobile performance (<1MB payload)",
    ],
  },
  {
    termKey: "tight",
    label: "Unquantified Budget/Schedule ('tight')",
    pattern: "\\btight\\b",
    category: "constraints",
    riskLevel: "high",
    riskRationale:
      '"Tight" (budget or timeline) requires an explicit numeric cap or date to prevent scope mismatch.',
    clarifyingQuestion:
      'What exact numeric budget ceiling or hard calendar deadline defines "tight" for this project?',
    quickOptions: [
      "Share fixed budget cap",
      "Trim scope to MVP to fit budget",
      "Confirm hard calendar deadline",
    ],
  },
];

function spansOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Scans `rawText` for curated subjective/unquantified trap words and produces
 * guaranteed `unclear` AuditItems with exact verified `[start, end]` offsets,
 * skipping matches already covered by `existingItems` on the same `messageIndex`.
 */
export function scanVagueTerms(
  rawText: string,
  messageIndex: number,
  existingItems: AuditItem[] = []
): AuditItem[] {
  if (!rawText) return [];

  const sameMessageSpans = existingItems
    .filter((item) => item.quoteSpan && item.quoteSpan.messageIndex === messageIndex)
    .map((item) => item.quoteSpan!);

  const sameMessageQuotesLower = sameMessageSpans.map((s) => s.quote.toLowerCase());
  const flaggedTermKeys = new Set<string>();
  const addedItems: AuditItem[] = [];

  for (const entry of VAGUE_LEXICON) {
    if (flaggedTermKeys.has(entry.termKey)) continue;

    const regex = new RegExp(entry.pattern, "gi");
    const match = regex.exec(rawText);
    if (!match || match.index === undefined) continue;

    const start = match.index;
    const end = start + match[0].length;
    const exactQuote = rawText.slice(start, end);

    const overlapsExistingSpan = sameMessageSpans.some((span) =>
      spansOverlap(start, end, span.start, span.end)
    );
    const alreadyQuotedSameTerm = sameMessageQuotesLower.some((q) => {
      const checkRe = new RegExp(entry.pattern, "i");
      return checkRe.test(q);
    });

    const alreadyUnclearOnSameTerm = existingItems.some(
      (item) =>
        item.quoteSpan?.messageIndex === messageIndex &&
        item.status === "unclear" &&
        new RegExp(entry.pattern, "i").test(item.quoteSpan.quote)
    );

    if (overlapsExistingSpan || alreadyQuotedSameTerm || alreadyUnclearOnSameTerm) {
      flaggedTermKeys.add(entry.termKey);
      continue;
    }

    flaggedTermKeys.add(entry.termKey);
    addedItems.push({
      id: `vague-m${messageIndex}-${entry.termKey}-${start}`,
      category: entry.category,
      title: entry.label,
      detail: `Vague phrase "${exactQuote}" requires concrete specification.`,
      status: "unclear",
      provenance: "to_be_confirmed",
      riskLevel: entry.riskLevel,
      riskRationale: entry.riskRationale,
      quoteSpan: {
        messageIndex,
        quote: exactQuote,
        start,
        end,
        verified: true,
      },
      clarifyingQuestion: entry.clarifyingQuestion,
      quickOptions: [...entry.quickOptions],
      freelancerNote: null,
      dismissed: false,
    });
  }

  return addedItems;
}
