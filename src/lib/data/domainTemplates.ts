import type {
  ProjectDomain,
  RequirementCategory,
  RiskLevel,
} from "../core/schemas";

export interface DomainDecisionTemplate {
  id: string;
  category: RequirementCategory;
  title: string;
  riskLevel: RiskLevel;
  riskRationale: string;
  clarifyingQuestion: string;
  quickOptions: string[];
  keywords: string[];
}

export interface DomainTemplate {
  domain: ProjectDomain;
  label: string;
  description: string;
  expectedDecisions: DomainDecisionTemplate[];
}

const GENERAL_DECISIONS: DomainDecisionTemplate[] = [
  {
    id: "gen-deliverables",
    category: "deliverables",
    title: "Exact Final Deliverables & Formats",
    riskLevel: "high",
    riskRationale:
      "Without a concrete list of deliverables and output formats, scope creep is likely at handoff.",
    clarifyingQuestion:
      "What exact final deliverables and file formats do you expect at completion?",
    quickOptions: [
      "Deployed live site + source repo",
      "Figma file + PDF spec",
      "Google Docs copy deck",
    ],
    keywords: ["deliverable", "pages", "screens", "deck", "repo", "figma"],
  },
  {
    id: "gen-features",
    category: "features",
    title: "Core Functional Requirements",
    riskLevel: "high",
    riskRationale:
      "Unquantified feature lists lead to conflicting assumptions about what is in vs. out of scope.",
    clarifyingQuestion:
      "Which core features are mandatory for version 1 versus optional for later?",
    quickOptions: [
      "MVP core only",
      "Include payments/integrations",
      "Phase 2 backlog for extras",
    ],
    keywords: ["feature", "checkout", "form", "login", "dashboard", "filter"],
  },
  {
    id: "gen-constraints",
    category: "constraints",
    title: "Budget, Tech Stack & Brand Constraints",
    riskLevel: "medium",
    riskRationale:
      "Missing technical, budget, or brand constraints can force rework after initial work starts.",
    clarifyingQuestion:
      "Are there fixed budget limits, technical stack rules, or brand guidelines we must follow?",
    quickOptions: [
      "Existing brand kit applies",
      "No strict stack preference",
      "Fixed budget cap applies",
    ],
    keywords: ["budget", "stack", "brand", "mobile", "wcag", "stripe"],
  },
  {
    id: "gen-timeline",
    category: "timeline",
    title: "Concrete Target Launch Date & Milestones",
    riskLevel: "high",
    riskRationale:
      "Terms like 'ASAP' or 'soon' cannot be scheduled and create deadline disputes.",
    clarifyingQuestion:
      "What is your target launch date and are there intermediate milestone deadlines?",
    quickOptions: [
      "2 weeks from kickoff",
      "30 days / next month",
      "Specific fixed event date",
    ],
    keywords: ["june", "july", "monday", "friday", "week", "date", "deadline"],
  },
  {
    id: "gen-responsibilities",
    category: "responsibilities",
    title: "Client-Provided Assets & Dependencies",
    riskLevel: "medium",
    riskRationale:
      "Work stalls if it is unclear who supplies copy, imagery, credentials, or third-party accounts.",
    clarifyingQuestion:
      "Which assets (copy, photos, domain/hosting access, brand files) will your team provide and when?",
    quickOptions: [
      "Client provides copy & photos",
      "Freelancer sources stock/placeholder",
      "Client provides hosting credentials",
    ],
    keywords: ["provide", "assets", "photos", "domain", "hosting", "copy"],
  },
  {
    id: "gen-dod",
    category: "definition_of_done",
    title: "Approval Sign-Off & Revision Rounds",
    riskLevel: "medium",
    riskRationale:
      "Undefined sign-off criteria and unlimited revisions prolong final acceptance.",
    clarifyingQuestion:
      "Who gives final approval and how many revision rounds are included in this scope?",
    quickOptions: [
      "2 revision rounds + founder sign-off",
      "Single stakeholder approval",
      "Acceptance criteria checklist",
    ],
    keywords: ["approval", "sign-off", "revision", "acceptance", "qa"],
  },
];

export const DOMAIN_TEMPLATES: Record<ProjectDomain, DomainTemplate> = {
  general: {
    domain: "general",
    label: "General Freelance Project",
    description:
      "Balanced scope checks across deliverables, features, constraints, timeline, ownership, and sign-off.",
    expectedDecisions: GENERAL_DECISIONS,
  },
  web_dev: {
    domain: "web_dev",
    label: "Web Development",
    description:
      "Covers pages/routes, integrations (auth/payments/CMS), hosting ownership, responsive targets, and launch QA.",
    expectedDecisions: [
      {
        ...GENERAL_DECISIONS[0],
        id: "web-deliverables",
        title: "Exact Page Count & Application Routes",
        clarifyingQuestion:
          "How many pages or core views are included, and what is the expected tech/CMS setup?",
        quickOptions: [
          "1-page landing site",
          "4-5 marketing pages",
          "Full web app with dashboard",
        ],
      },
      {
        ...GENERAL_DECISIONS[1],
        id: "web-features",
        title: "Payments, Forms & Backend Integrations",
        clarifyingQuestion:
          "Do forms or checkout need database persistence, email notifications, or payment gateways (e.g., Stripe)?",
        quickOptions: [
          "Email-only contact form",
          "Stripe checkout (pickup/delivery)",
          "Full CMS + database",
        ],
      },
      {
        ...GENERAL_DECISIONS[2],
        id: "web-constraints",
        title: "Hosting, Performance & Browser/Mobile Targets",
        clarifyingQuestion:
          "Where will the site be hosted and are there specific performance or device support requirements?",
        quickOptions: [
          "Vercel / Netlify static/SSR",
          "Existing client hosting",
          "Mobile-first responsive required",
        ],
      },
      {
        ...GENERAL_DECISIONS[3],
        id: "web-timeline",
        title: "Staging Preview & Production Launch Date",
        riskRationale:
          "Unanchored launch dates ('ASAP' or 'next week') prevent realistic sprint scheduling and DNS cutover planning.",
        clarifyingQuestion:
          "What exact date do you need the staging preview and final production launch live?",
        quickOptions: [
          "Staging in 10 days, launch in 3 weeks",
          "Fixed launch date (e.g., June 20)",
          "Flexible 30-day rollout",
        ],
        keywords: [
          ...GENERAL_DECISIONS[3].keywords,
          "launch",
          "staging",
          "deploy",
        ],
      },
      {
        ...GENERAL_DECISIONS[4],
        id: "web-responsibilities",
        title: "Domain, Hosting Credentials & Content Assets",
        clarifyingQuestion:
          "Who owns domain/hosting setup, and will you supply final copy and product photography before build?",
        quickOptions: [
          "Client owns domain & supplies photos",
          "Client provides copy by kickoff",
          "Placeholder content for MVP",
        ],
        keywords: [
          ...GENERAL_DECISIONS[4].keywords,
          "namecheap",
          "cloudflare",
          "credentials",
        ],
      },
      {
        ...GENERAL_DECISIONS[5],
        id: "web-dod",
        title: "Cross-Browser QA, Lighthouse & Launch Sign-Off",
        riskRationale:
          "Without explicit browser QA, checkout testing, and revision caps, post-launch fixes expand endlessly.",
        clarifyingQuestion:
          "What launch checks (mobile QA, test payment, Lighthouse score) and revision rounds confirm completion?",
        quickOptions: [
          "2 revision rounds + live smoke test",
          "Mobile + desktop QA + test order pass",
          "Owner sign-off on staging URL",
        ],
        keywords: [
          ...GENERAL_DECISIONS[5].keywords,
          "browser",
          "lighthouse",
          "smoke test",
        ],
      },
    ],
  },
  ui_ux: {
    domain: "ui_ux",
    label: "UI/UX Design",
    description:
      "Covers user flows, viewports, design system tokens, prototype interactivity, and developer handoff.",
    expectedDecisions: [
      {
        ...GENERAL_DECISIONS[0],
        id: "ux-deliverables",
        title: "Screen Count, Prototype & Handoff Format",
        clarifyingQuestion:
          "How many key screens/flows should be designed, and do you need a clickable Figma prototype + component library?",
        quickOptions: [
          "Figma wireframes + 5 key screens",
          "Interactive Figma prototype + tokens",
          "Full design system handoff",
        ],
      },
      {
        ...GENERAL_DECISIONS[1],
        id: "ux-features",
        title: "User Roles, States & Interactive Flows",
        clarifyingQuestion:
          "Which user roles (e.g., Admin, Viewer) and edge states (empty, error, loading) must be designed?",
        quickOptions: [
          "Single user role",
          "Admin + standard user roles",
          "Full role matrix + empty/error states",
        ],
      },
      {
        ...GENERAL_DECISIONS[2],
        id: "ux-constraints",
        title: "Breakpoints & Accessibility Standards",
        clarifyingQuestion:
          "Which primary breakpoints (desktop 1440px, mobile) and accessibility standards (WCAG AA) are required?",
        quickOptions: [
          "Desktop-first (1440px)",
          "Desktop + Mobile responsive",
          "WCAG AA contrast compliance",
        ],
      },
      {
        ...GENERAL_DECISIONS[3],
        id: "ux-timeline",
        title: "Wireframe Review & Prototype Demo Date",
        riskRationale:
          "Design reviews stall when wireframe approval and board/stakeholder demo dates are left unscheduled.",
        clarifyingQuestion:
          "When is the wireframe checkpoint and final date you need the clickable prototype ready for demo?",
        quickOptions: [
          "Wireframes in 5 days, UI in 2 weeks",
          "Fixed stakeholder/board demo date",
          "Weekly design crit cadence",
        ],
        keywords: [
          ...GENERAL_DECISIONS[3].keywords,
          "demo",
          "wireframe",
          "prototype",
        ],
      },
      {
        ...GENERAL_DECISIONS[4],
        id: "ux-responsibilities",
        title: "Brand Kit, Existing Screens & Research Access",
        riskRationale:
          "UI redesigns drift off-brand if existing Figma files, analytics insights, and copy ownership are unclear.",
        clarifyingQuestion:
          "Will your team share existing Figma files, brand tokens, and real product data before design starts?",
        quickOptions: [
          "Client shares Figma kit + brand colors",
          "Client provides real sample data/copy",
          "Designer audits live app directly",
        ],
        keywords: [
          ...GENERAL_DECISIONS[4].keywords,
          "figma",
          "brand kit",
          "analytics",
          "tokens",
        ],
      },
      {
        ...GENERAL_DECISIONS[5],
        id: "ux-dod",
        title: "Design Critique Sign-Off & Dev Handoff Spec",
        riskRationale:
          "Unclear stakeholder sign-off and missing handoff annotations cause implementation mismatches.",
        clarifyingQuestion:
          "Who signs off on the final Figma prototype and how many iteration rounds are included?",
        quickOptions: [
          "Head of Product sign-off + 2 rounds",
          "Async Loom walkthrough + dev specs",
          "Component tokens + redline handoff",
        ],
        keywords: [
          ...GENERAL_DECISIONS[5].keywords,
          "head of product",
          "handoff",
          "iteration",
        ],
      },
    ],
  },
  content: {
    domain: "content",
    label: "Content & Copywriting",
    description:
      "Covers word/email counts, brand voice rules, SEO keywords, source SMEs, and editorial approvals.",
    expectedDecisions: [
      {
        ...GENERAL_DECISIONS[0],
        id: "content-deliverables",
        title: "Exact Piece Count, Word Ranges & Channels",
        clarifyingQuestion:
          "How many pages, emails, or sections are included and what approximate length is expected for each?",
        quickOptions: [
          "Landing page + 3-email sequence",
          "Landing page copy only",
          "Full funnel + FAQ + product copy",
        ],
      },
      {
        ...GENERAL_DECISIONS[1],
        id: "content-features",
        title: "Offers, Pricing Tiers & CTA Structure",
        clarifyingQuestion:
          "What exact product tiers, pricing details, and calls-to-action should the copy communicate?",
        quickOptions: [
          "2 pricing tiers + FAQ",
          "Single flagship offer",
          "Custom enterprise quote CTA",
        ],
      },
      {
        ...GENERAL_DECISIONS[2],
        id: "content-constraints",
        title: "Brand Voice, Forbidden Phrases & SEO Terms",
        clarifyingQuestion:
          "Are there tone examples, mandatory terms, or phrases to avoid in the copy?",
        quickOptions: [
          "Warm, conversational, non-corporate",
          "Strict brand style guide applies",
          "Include target SEO keywords",
        ],
      },
      {
        ...GENERAL_DECISIONS[3],
        id: "content-timeline",
        title: "First Draft, SME Input & Publishing Dates",
        riskRationale:
          "Editorial schedules slip if subject-matter input deadlines and first-draft dates are not locked.",
        clarifyingQuestion:
          "When will product facts arrive, and what are your target dates for first draft and final publish-ready copy?",
        quickOptions: [
          "SME notes Friday, draft in 5 days",
          "Launch campaign next month",
          "Staggered page-then-email delivery",
        ],
        keywords: [
          ...GENERAL_DECISIONS[3].keywords,
          "publish",
          "draft",
          "campaign",
        ],
      },
      {
        ...GENERAL_DECISIONS[4],
        id: "content-responsibilities",
        title: "Subject-Matter Input & Product Facts",
        clarifyingQuestion:
          "Who will supply verified product facts, pricing, and customer proof/testimonials?",
        quickOptions: [
          "Founder provides product notes",
          "Existing deck/website reference",
          "Interview call before drafting",
        ],
        keywords: [
          ...GENERAL_DECISIONS[4].keywords,
          "founder",
          "tasting notes",
          "pricing",
          "testimonials",
        ],
      },
      {
        ...GENERAL_DECISIONS[5],
        id: "content-dod",
        title: "Editorial Review Rounds & Final Proof Sign-Off",
        riskRationale:
          "Open-ended wordsmithing cycles delay campaign launches unless revision rounds and final approvers are explicit.",
        clarifyingQuestion:
          "How many editorial revision rounds are included and who gives final copy sign-off?",
        quickOptions: [
          "2 edit rounds + founder approval",
          "1 structural pass + 1 line-edit pass",
          "Google Doc comments resolved",
        ],
        keywords: [
          ...GENERAL_DECISIONS[5].keywords,
          "editorial",
          "proof",
          "founder",
        ],
      },
    ],
  },
};

export const ALL_PROJECT_DOMAINS: ProjectDomain[] = [
  "general",
  "web_dev",
  "ui_ux",
  "content",
];

export function getDomainTemplate(domain: ProjectDomain): DomainTemplate {
  return DOMAIN_TEMPLATES[domain] ?? DOMAIN_TEMPLATES.general;
}

export function getDomainDecisionByCategory(
  domain: ProjectDomain,
  category: RequirementCategory
): DomainDecisionTemplate | undefined {
  return getDomainTemplate(domain).expectedDecisions.find(
    (decision) => decision.category === category
  );
}
