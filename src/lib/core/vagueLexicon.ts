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
  {
    termKey: "beautiful",
    label: "Subjective Visual Goal ('beautiful')",
    pattern: "\\bbeau+t[iy]?fu+l+\\b|\\bbeutiful+\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      'What looks "beautiful" is subjective and often triggers visual rework without concrete style references.',
    clarifyingQuestion:
      'What 2-3 example websites or visual direction (colors, typography, mood) define "beautiful" for you?',
    quickOptions: [
      "Share 2-3 reference websites",
      "Match existing brand guidelines",
      "Minimalist high-contrast layout",
    ],
  },
  {
    termKey: "happy",
    label: "Subjective Success Metric ('happy')",
    pattern:
      "\\bmakes?\\s+(?:us|me|everyone|clients?|users?)\\s+happy\\b|\\bhappy\\b",
    category: "definition_of_done",
    riskLevel: "medium",
    riskRationale:
      'Client satisfaction without measurable acceptance checks makes final sign-off ambiguous.',
    clarifyingQuestion:
      "What concrete outcomes, features, or review checks will confirm the project is ready for final sign-off?",
    quickOptions: [
      "All requested pages live + mobile QA passed",
      "Up to 2 structured revision rounds",
      "Checklist walkthrough on staging link",
    ],
  },
  {
    termKey: "some-unquantified",
    label: "Unquantified Scope ('some ...')",
    pattern:
      "\\bsome\\s+(?:buttons?|features?|pages?|sections?|animations?|icons?|screens?|forms?|changes?|tweaks?|stuff|things?)\\b",
    category: "features",
    riskLevel: "high",
    riskRationale:
      '"Some ..." leaves exact component count and interactive behavior undefined.',
    clarifyingQuestion:
      "How many items are needed, and what specific action should each button or interactive element perform?",
    quickOptions: [
      "List exact buttons and their click actions",
      "Static navigation links only",
      "Confirm exact section/feature count",
    ],
  },
  {
    termKey: "a-few",
    label: "Unquantified Count ('a few ...')",
    pattern:
      "\\ba\\s+few\\s+(?:buttons?|features?|pages?|sections?|screens?|tweaks?|changes?)\\b",
    category: "features",
    riskLevel: "medium",
    riskRationale:
      '"A few" hides the exact item count and scope boundary.',
    clarifyingQuestion:
      "Could you share the exact count and list of items you have in mind?",
    quickOptions: [
      "2-3 items with defined actions",
      "4-5 items on main screen",
      "Lock exact list before kickoff",
    ],
  },
  {
    termKey: "cool",
    label: "Subjective Direction ('cool' / 'stunning')",
    pattern:
      "\\b(?:cool|awesome|amazing|stunning|gorgeous|pretty|sleek)\\b",
    category: "constraints",
    riskLevel: "medium",
    riskRationale:
      "Subjective style adjectives need concrete design references or component behavior.",
    clarifyingQuestion:
      "Are there 1-2 live examples showing the exact look or interaction feel you have in mind?",
    quickOptions: [
      "Share 1-2 reference links",
      "Focus on crisp typography & clean layout",
      "Include subtle hover transitions only",
    ],
  },
  {
    termKey: "quick",
    label: "Unquantified Timeline ('quick')",
    pattern: "\\bqu+i+c?k\\b(?!\\s+(?:one|question|note|update|chat|call)\\b)",
    category: "timeline",
    riskLevel: "high",
    riskRationale:
      '"Quick" implies urgency without establishing an actual kickoff or launch date.',
    clarifyingQuestion:
      'What exact target calendar date do you need for the first preview and final launch?',
    quickOptions: [
      "Within 7-10 days",
      "Within 2-3 weeks",
      "Specific fixed launch date",
    ],
  },
  {
    termKey: "affordable",
    label: "Unquantified Budget ('affordable' / 'reasonable')",
    pattern: "\\b(?:affordable|cheap|budget-friendly|reasonable)\\b",
    category: "constraints",
    riskLevel: "high",
    riskRationale:
      "Budget adjectives vary wildly across clients and must be pinned to a real range before scoping.",
    clarifyingQuestion:
      "What target budget range are you comfortable investing for this initial release?",
    quickOptions: [
      "Under $1,000 MVP scope",
      "$1,000 - $3,000 range",
      "Share fixed maximum cap",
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

const TYPO_CANONICAL_MAP: Record<string, string> = {
  soon: "soon",
  son: "soon", // reached from "sooon" via single-char collapse (guard skips literal "son")
  asap: "asap",
  fast: "fast",
  fas: "fast",
  clean: "clean",
  clen: "clean",
  tight: "tight",
  tite: "tight",
  nice: "nice",
  simple: "simple",
  simpel: "simple",
  simpl: "simple",
  modern: "modern",
  mdern: "modern",
  modrn: "modern",
  quik: "quick",
  quick: "quick",
  quikly: "quickly",
  quickly: "quickly",
  beutiful: "beautiful",
  beautful: "beautiful",
  beautifull: "beautiful",
  beautiful: "beautiful",
  happy: "happy",
  hapy: "happy",
};

function resolveTypoTermKey(token: string): string | null {
  const lower = token.toLowerCase();
  if (lower.length < 3 || lower === "son") return null;

  const leetNormalized = lower.replace(/0/g, "o").replace(/1/g, "l");
  const collapsedDouble = leetNormalized.replace(/(.)\1{2,}/g, "$1$1");
  const collapsedSingle = leetNormalized.replace(/(.)\1+/g, "$1");

  return (
    TYPO_CANONICAL_MAP[collapsedDouble] ??
    TYPO_CANONICAL_MAP[collapsedSingle] ??
    null
  );
}

/**
 * Scans `rawText` for curated subjective/unquantified trap words (including common
 * misspellings/repeated-letter variants) and produces guaranteed `unclear` AuditItems
 * with exact verified `[start, end]` offsets, skipping matches already covered by
 * `existingItems` on the same `messageIndex`.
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
  const entriesByKey = new Map(VAGUE_LEXICON.map((entry) => [entry.termKey, entry]));

  const pushDetectedItem = (
    entry: VagueTermEntry,
    start: number,
    end: number
  ): boolean => {
    const exactQuote = rawText.slice(start, end);
    const overlapsExistingSpan =
      sameMessageSpans.some((span) =>
        spansOverlap(start, end, span.start, span.end)
      ) ||
      addedItems.some(
        (item) =>
          item.quoteSpan &&
          spansOverlap(start, end, item.quoteSpan.start, item.quoteSpan.end)
      );

    if (overlapsExistingSpan) {
      return false;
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
    return true;
  };

  for (const entry of VAGUE_LEXICON) {
    if (flaggedTermKeys.has(entry.termKey)) continue;

    const regex = new RegExp(entry.pattern, "gi");
    const match = regex.exec(rawText);
    if (!match || match.index === undefined) continue;

    const start = match.index;
    const end = start + match[0].length;

    const alreadyQuotedSameTerm = sameMessageQuotesLower.some((q) =>
      new RegExp(entry.pattern, "i").test(q)
    );
    const alreadyUnclearOnSameTerm = existingItems.some(
      (item) =>
        item.quoteSpan?.messageIndex === messageIndex &&
        item.status === "unclear" &&
        new RegExp(entry.pattern, "i").test(item.quoteSpan.quote)
    );

    if (alreadyQuotedSameTerm || alreadyUnclearOnSameTerm) {
      flaggedTermKeys.add(entry.termKey);
      continue;
    }

    if (!pushDetectedItem(entry, start, end)) {
      flaggedTermKeys.add(entry.termKey);
    }
  }

  // Second pass: catch misspelled or elongated single-word traps (e.g. "sooon", "s00n", "beutiful")
  const tokenRegex = /\b[A-Za-z0-9]{3,24}\b/g;
  let tokenMatch: RegExpExecArray | null;
  while ((tokenMatch = tokenRegex.exec(rawText)) !== null) {
    const word = tokenMatch[0];
    const start = tokenMatch.index;
    const end = start + word.length;
    const matchedKey = resolveTypoTermKey(word);
    if (!matchedKey || flaggedTermKeys.has(matchedKey)) continue;

    const entry = entriesByKey.get(matchedKey);
    if (!entry) continue;

    if (
      matchedKey === "quick" &&
      /^qu+i+c?k\s+(?:one|question|note|update|chat|call)\b/i.test(
        rawText.slice(start)
      )
    ) {
      continue;
    }

    const alreadyCoveredInExisting = sameMessageQuotesLower.some((q) =>
      q.includes(word.toLowerCase())
    );
    if (alreadyCoveredInExisting) {
      flaggedTermKeys.add(entry.termKey);
      continue;
    }

    pushDetectedItem(entry, start, end);
  }

  return addedItems;
}
