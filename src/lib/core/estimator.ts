import { getDomainTemplate } from "../data/domainTemplates";
import type {
  AuditItem,
  ChecklistItem,
  EstimateConfig,
  EstimateCurrency,
  EstimateItem,
  ProjectDomain,
  RequirementCategory,
} from "./schemas";

export const DEFAULT_ESTIMATE_CONFIG: EstimateConfig = {
  hourlyRate: 50,
  currency: "USD",
  contingencyPercent: 15,
};

export const CURRENCY_SYMBOLS: Record<EstimateCurrency, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  INR: "₹",
  CAD: "CA$",
  AUD: "A$",
};

export interface EstimateTotals {
  subtotalMinHours: number;
  subtotalMaxHours: number;
  contingencyMinHours: number;
  contingencyMaxHours: number;
  totalMinHours: number;
  totalMaxHours: number;
  totalMinCost: number;
  totalMaxCost: number;
}

export interface EstimateSummary extends EstimateTotals {
  config: EstimateConfig;
  items: EstimateItem[];
  excludedOpenItems: AuditItem[];
}

export function formatCurrencyAmount(
  amount: number,
  currency: EstimateCurrency
): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? "$";
  return `${symbol}${Math.round(amount).toLocaleString("en-US")}`;
}

export function formatCurrencyRange(
  min: number,
  max: number,
  currency: EstimateCurrency
): string {
  const roundedMin = Math.round(min);
  const roundedMax = Math.round(max);
  if (roundedMin === roundedMax) {
    return formatCurrencyAmount(roundedMin, currency);
  }
  return `${formatCurrencyAmount(roundedMin, currency)}–${formatCurrencyAmount(roundedMax, currency)}`;
}

export function formatHourRange(minHours: number, maxHours: number): string {
  const cleanMin = Math.round(minHours * 10) / 10;
  const cleanMax = Math.round(maxHours * 10) / 10;
  if (cleanMin === cleanMax) {
    return `${cleanMin} hrs`;
  }
  return `${cleanMin}–${cleanMax} hrs`;
}

interface KeywordEffortRule {
  id: string;
  pattern: RegExp;
  label: string;
  minHours: number;
  maxHours: number;
}

const KEYWORD_EFFORT_RULES: KeywordEffortRule[] = [
  {
    id: "stripe-checkout",
    pattern: /\b(?:stripe|checkout|payment|e-?commerce|online\s+ordering)\b/i,
    label: "Checkout & payment integration",
    minHours: 10,
    maxHours: 16,
  },
  {
    id: "auth-roles",
    pattern:
      /\b(?:auth(?:entication)?|user\s+accounts?|login|sign-?up|roles?|admin|viewer|rbac)\b/i,
    label: "Authentication & user role permissions",
    minHours: 8,
    maxHours: 14,
  },
  {
    id: "analytics-dashboard",
    pattern: /\b(?:analytics\s+dashboard|dashboard|reporting\s+tab|charts?)\b/i,
    label: "Dashboard UI & reporting views",
    minHours: 12,
    maxHours: 20,
  },
  {
    id: "component-library",
    pattern:
      /\b(?:component\s+library|design\s+system|design\s+tokens|figma)\b/i,
    label: "Design system / Figma component library",
    minHours: 10,
    maxHours: 16,
  },
  {
    id: "interactive-prototype",
    pattern: /\b(?:interactive\s+prototype|clickable\s+prototype|prototype)\b/i,
    label: "Interactive clickable prototype",
    minHours: 6,
    maxHours: 10,
  },
  {
    id: "email-sequence",
    pattern: /\b(?:welcome\s+(?:emails?|sequence|flow)|email\s+sequence)\b/i,
    label: "Email sequence copywriting & flow",
    minHours: 6,
    maxHours: 10,
  },
  {
    id: "landing-copy",
    pattern:
      /\b(?:landing\s+page\s+copy|copywriting|messaging|faq|brand\s+voice)\b/i,
    label: "Conversion copywriting & messaging",
    minHours: 4,
    maxHours: 8,
  },
  {
    id: "responsive-viewport",
    pattern: /\b(?:mobile|responsive|breakpoints?|1440px|desktop\s+first|viewport)\b/i,
    label: "Responsive layout & breakpoint QA",
    minHours: 4,
    maxHours: 7,
  },
  {
    id: "accessibility-qa",
    pattern: /\b(?:wcag|accessibility|a11y|lighthouse|seo)\b/i,
    label: "Accessibility & performance standards",
    minHours: 3,
    maxHours: 5,
  },
  {
    id: "cms-api",
    pattern: /\b(?:cms|blog|sanity|contentful|wordpress|webhook|api|integration)\b/i,
    label: "CMS / external API integration",
    minHours: 6,
    maxHours: 12,
  },
  {
    id: "revision-qa",
    pattern: /\b(?:revisions?|sign-?off|approval|acceptance|definition\s+of\s+done)\b/i,
    label: "Review, revision & acceptance cycle",
    minHours: 2,
    maxHours: 4,
  },
  {
    id: "hosting-dns",
    pattern: /\b(?:domain|namecheap|hosting|vercel|deploy(?:ment)?|dns)\b/i,
    label: "Domain, hosting & launch configuration",
    minHours: 2,
    maxHours: 3,
  },
];

const DOMAIN_CATEGORY_BASELINES: Record<
  ProjectDomain,
  Partial<Record<RequirementCategory, { min: number; max: number }>>
> = {
  web_dev: {
    deliverables: { min: 6, max: 10 },
    features: { min: 5, max: 8 },
    constraints: { min: 3, max: 5 },
    definition_of_done: { min: 2, max: 4 },
  },
  ui_ux: {
    deliverables: { min: 5, max: 9 },
    features: { min: 4, max: 7 },
    constraints: { min: 3, max: 5 },
    definition_of_done: { min: 2, max: 3 },
  },
  content: {
    deliverables: { min: 4, max: 7 },
    features: { min: 3, max: 5 },
    constraints: { min: 2, max: 4 },
    definition_of_done: { min: 1, max: 3 },
  },
  general: {
    deliverables: { min: 4, max: 8 },
    features: { min: 4, max: 7 },
    constraints: { min: 2, max: 4 },
    definition_of_done: { min: 2, max: 3 },
  },
};

function roundHalfHour(value: number): number {
  return Math.max(0.5, Math.round(value * 2) / 2);
}

function isPureScheduleOrBudgetMetadata(
  item: Pick<AuditItem, "category" | "title" | "detail">,
  matchedRules: KeywordEffortRule[],
  hasUnitMatch: boolean
): boolean {
  if (hasUnitMatch || matchedRules.length > 0) {
    return false;
  }
  const combined = `${item.title} ${item.detail}`;
  if (item.category === "timeline") {
    return true;
  }
  if (
    item.category === "constraints" &&
    /(?:\$\s*\d|budget|cap|fixed\s+price)/i.test(combined)
  ) {
    return true;
  }
  if (item.category === "responsibilities") {
    return !/\b(?:domain|dns|hosting|deploy|setup|assets|photos|migration)\b/i.test(
      combined
    );
  }
  return false;
}

export interface TextEffortHeuristic {
  minHours: number;
  maxHours: number;
  rationale: string;
}

/**
 * Computes a deterministic hour range and transparent rationale from requirement text
 * and project domain. Used both for baseline milestone estimates and scope-diff deltas.
 */
export function estimateEffortFromText(
  text: string,
  category: RequirementCategory,
  domain: ProjectDomain
): TextEffortHeuristic | null {
  const domainLabel = getDomainTemplate(domain).label;
  const pageMatch = text.match(/\b(\d{1,3})\s+(?:total\s+)?pages?\b/i);
  const screenMatch = text.match(/\b(\d{1,3})\s+screens?\b/i);
  const emailMatch = text.match(
    /\b(\d{1,3})\s+(?:welcome\s+)?emails?\b/i
  );
  const tierMatch = text.match(
    /\b(\d{1,3})\s+(?:subscription\s+|pricing\s+)?tiers?\b/i
  );

  const matchedRules = KEYWORD_EFFORT_RULES.filter((rule) =>
    rule.pattern.test(text)
  );

  if (pageMatch) {
    const count = Math.min(100, Math.max(1, Number(pageMatch[1])));
    const min = roundHalfHour(count * 3);
    const max = roundHalfHour(count * 5);
    return {
      minHours: min,
      maxHours: max,
      rationale: `${count} page${count === 1 ? "" : "s"} × 3–5 hrs/page (${domainLabel} baseline)`,
    };
  }

  if (screenMatch) {
    const count = Math.min(100, Math.max(1, Number(screenMatch[1])));
    const min = roundHalfHour(count * 2.5);
    const max = roundHalfHour(count * 4);
    return {
      minHours: min,
      maxHours: max,
      rationale: `${count} screen${count === 1 ? "" : "s"} × 2.5–4 hrs/screen (${domainLabel} baseline)`,
    };
  }

  if (emailMatch) {
    const count = Math.min(50, Math.max(1, Number(emailMatch[1])));
    const min = roundHalfHour(count * 2);
    const max = roundHalfHour(count * 3);
    return {
      minHours: min,
      maxHours: max,
      rationale: `${count} email${count === 1 ? "" : "s"} × 2–3 hrs/email (${domainLabel} baseline)`,
    };
  }

  if (tierMatch) {
    const count = Math.min(20, Math.max(1, Number(tierMatch[1])));
    const min = roundHalfHour(count * 2);
    const max = roundHalfHour(count * 3.5);
    return {
      minHours: min,
      maxHours: max,
      rationale: `${count} pricing tier${count === 1 ? "" : "s"} × 2–3.5 hrs/tier`,
    };
  }

  if (matchedRules.length > 0) {
    const topRules = matchedRules.slice(0, 2);
    const min = topRules.reduce((acc, r) => acc + r.minHours, 0);
    const max = topRules.reduce((acc, r) => acc + r.maxHours, 0);
    return {
      minHours: min,
      maxHours: max,
      rationale: `Complexity signal: ${topRules.map((r) => r.label).join(" + ")}`,
    };
  }

  const fallback = DOMAIN_CATEGORY_BASELINES[domain]?.[category];
  if (!fallback) {
    return null;
  }
  return {
    minHours: fallback.min,
    maxHours: fallback.max,
    rationale: `${domainLabel} baseline for confirmed ${category.replace("_", " ")} item`,
  };
}

export function calculateEstimateTotals(
  items: EstimateItem[],
  config: EstimateConfig
): EstimateTotals {
  const subtotalMinHours = items.reduce(
    (sum, item) => sum + Math.max(0, item.minHours),
    0
  );
  const subtotalMaxHours = items.reduce(
    (sum, item) => sum + Math.max(item.minHours, item.maxHours),
    0
  );

  const contingencyFactor = Math.max(0, config.contingencyPercent) / 100;
  const contingencyMinHours =
    Math.round(subtotalMinHours * contingencyFactor * 10) / 10;
  const contingencyMaxHours =
    Math.round(subtotalMaxHours * contingencyFactor * 10) / 10;

  const totalMinHours =
    Math.round((subtotalMinHours + contingencyMinHours) * 10) / 10;
  const totalMaxHours =
    Math.round((subtotalMaxHours + contingencyMaxHours) * 10) / 10;

  const rate = Math.max(0, config.hourlyRate);
  const totalMinCost = Math.round(totalMinHours * rate);
  const totalMaxCost = Math.round(totalMaxHours * rate);

  return {
    subtotalMinHours: Math.round(subtotalMinHours * 10) / 10,
    subtotalMaxHours: Math.round(subtotalMaxHours * 10) / 10,
    contingencyMinHours,
    contingencyMaxHours,
    totalMinHours,
    totalMaxHours,
    totalMinCost,
    totalMaxCost,
  };
}

/**
 * Deterministically maps confirmed audit items & domain signals into transparent
 * `freelancer_estimated` milestone hour/cost ranges while strictly excluding
 * open `unclear` / `missing` ("To be confirmed") items.
 */
export function buildDeterministicEstimates(
  auditItems: AuditItem[],
  checklist: ChecklistItem[],
  domain: ProjectDomain,
  config: EstimateConfig = DEFAULT_ESTIMATE_CONFIG,
  existingItems: EstimateItem[] = []
): EstimateSummary {
  const activeItems = auditItems.filter((item) => !item.dismissed);
  const confirmedItems = activeItems.filter(
    (item) => item.status === "confirmed"
  );
  const excludedOpenItems = activeItems.filter(
    (item) => item.status === "unclear" || item.status === "missing"
  );

  const existingBySourceId = new Map<string, EstimateItem>();
  const customStandaloneItems: EstimateItem[] = [];
  for (const existing of existingItems) {
    if (existing.sourceAuditItemId) {
      existingBySourceId.set(existing.sourceAuditItemId, existing);
    } else {
      customStandaloneItems.push({
        ...existing,
        provenance: "freelancer_estimated",
      });
    }
  }

  const derivedItems: EstimateItem[] = [];

  for (const item of confirmedItems) {
    const existing = existingBySourceId.get(item.id);
    if (existing?.customOverride) {
      derivedItems.push({
        ...existing,
        provenance: "freelancer_estimated",
      });
      continue;
    }

    const combined = `${item.title}. ${item.detail}`;
    const matchedRules = KEYWORD_EFFORT_RULES.filter((r) =>
      r.pattern.test(combined)
    );
    const hasUnitMatch =
      /\b\d{1,3}\s+(?:total\s+)?(?:pages?|screens?|emails?|tiers?)\b/i.test(
        combined
      );

    if (isPureScheduleOrBudgetMetadata(item, matchedRules, hasUnitMatch)) {
      continue;
    }

    const heuristic = estimateEffortFromText(combined, item.category, domain);
    if (!heuristic) {
      continue;
    }

    derivedItems.push({
      id: existing?.id ?? `est-${item.id}`,
      sourceAuditItemId: item.id,
      title: item.title,
      category: item.category,
      rationale: heuristic.rationale,
      minHours: heuristic.minHours,
      maxHours: heuristic.maxHours,
      provenance: "freelancer_estimated",
      customOverride: false,
    });
  }

  // Also include ready custom checklist deliverables added manually by freelancer if not already represented
  for (const chk of checklist) {
    if (
      chk.blocked ||
      !chk.id.startsWith("chk-custom-") ||
      existingItems.some((e) => e.id === `est-${chk.id}`)
    ) {
      continue;
    }
    const heuristic = estimateEffortFromText(chk.title, chk.category, domain);
    if (heuristic) {
      derivedItems.push({
        id: `est-${chk.id}`,
        sourceAuditItemId: null,
        title: chk.title,
        category: chk.category,
        rationale: `${heuristic.rationale} (custom checklist deliverable)`,
        minHours: heuristic.minHours,
        maxHours: heuristic.maxHours,
        provenance: "freelancer_estimated",
        customOverride: false,
      });
    }
  }

  const items = [...derivedItems, ...customStandaloneItems];
  const totals = calculateEstimateTotals(items, config);

  return {
    config,
    items,
    excludedOpenItems,
    ...totals,
  };
}
