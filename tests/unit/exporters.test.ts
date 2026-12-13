import { describe, expect, it } from "vitest";
import {
  formatEmailQuestions,
  formatMarkdownBrief,
  formatPlainTextBrief,
  formatProvenanceLabel,
  formatWhatsAppQuestions,
  getOpenQuestions,
} from "@/lib/utils/exporters";
import { calculateReadiness } from "@/lib/core/readiness";
import type { AuditItem, BriefState } from "@/lib/core/schemas";

function buildFixtureState(overrides: Partial<BriefState> = {}): BriefState {
  const auditItems: AuditItem[] = [
    {
      id: "a-confirmed-client",
      category: "deliverables",
      title: "4-Page Bakery Site",
      detail: "4 pages: Home, Menu, Order, Contact",
      status: "confirmed",
      provenance: "client_quoted",
      riskLevel: "low",
      riskRationale: "Explicitly stated by client.",
      quoteSpan: {
        messageIndex: 0,
        quote: "4 pages (Home, Menu, Order, Contact)",
        start: 8,
        end: 44,
        verified: true,
      },
      clarifyingQuestion: null,
      quickOptions: [],
      freelancerNote: null,
      dismissed: false,
    },
    {
      id: "a-confirmed-freelancer",
      category: "definition_of_done",
      title: "Revision Cap",
      detail: "2 revision rounds + owner sign-off",
      status: "confirmed",
      provenance: "freelancer_clarified",
      riskLevel: "low",
      riskRationale: "Clarified in Grill Mode.",
      quoteSpan: null,
      clarifyingQuestion: null,
      quickOptions: [],
      freelancerNote: "Confirmed on kickoff call",
      dismissed: false,
    },
    {
      id: "a-low-unclear",
      category: "features",
      title: "Optional Blog",
      detail: "Mentioned blog as nice to have",
      status: "unclear",
      provenance: "to_be_confirmed",
      riskLevel: "low",
      riskRationale: "Unclear if v1 or Phase 2.",
      quoteSpan: null,
      clarifyingQuestion: "Is the blog required for v1 or Phase 2?",
      quickOptions: ["Phase 2"],
      freelancerNote: null,
      dismissed: false,
    },
    {
      id: "a-high-missing",
      category: "timeline",
      title: "Target Launch Date",
      detail: "To be confirmed",
      status: "missing",
      provenance: "to_be_confirmed",
      riskLevel: "high",
      riskRationale: "Client only said ASAP.",
      quoteSpan: null,
      clarifyingQuestion: "What exact calendar date do you want to launch?",
      quickOptions: ["June 20"],
      freelancerNote: null,
      dismissed: false,
    },
    {
      id: "a-medium-unclear",
      category: "constraints",
      title: "Hosting Provider",
      detail: "Requested lightweight hosting",
      status: "unclear",
      provenance: "to_be_confirmed",
      riskLevel: "medium",
      riskRationale: "Hosting ownership not decided.",
      quoteSpan: null,
      clarifyingQuestion: "Will we deploy to Vercel or existing hosting?",
      quickOptions: ["Vercel"],
      freelancerNote: null,
      dismissed: false,
    },
    {
      id: "a-dismissed-high",
      category: "responsibilities",
      title: "Legacy Print Brochure",
      detail: "To be confirmed",
      status: "missing",
      provenance: "to_be_confirmed",
      riskLevel: "high",
      riskRationale: "Not applicable.",
      quoteSpan: null,
      clarifyingQuestion: "Should this dismissed question appear?",
      quickOptions: [],
      freelancerNote: null,
      dismissed: true,
    },
  ];

  const base: BriefState = {
    id: "brief-export-test",
    domain: "web_dev",
    createdAt: "2026-06-01T10:00:00.000Z",
    updatedAt: "2026-06-01T10:05:00.000Z",
    mode: "mock",
    messages: [
      {
        id: "msg-0",
        index: 0,
        label: "Initial Request",
        rawText: "We need 4 pages (Home, Menu, Order, Contact) ASAP.",
        timestamp: "2026-06-01T10:00:00.000Z",
      },
    ],
    auditItems,
    briefSummary: {
      projectTitle: "Artisan Bakery Website Brief",
      deliverables: "4 pages: Home, Menu, Order, Contact",
      features: "To be confirmed",
      constraints: "To be confirmed",
      timeline: "To be confirmed",
      responsibilities: "Client provides photos",
      definitionOfDone: "2 revision rounds + owner sign-off",
    },
    checklist: [
      {
        id: "chk-1",
        title: "Scaffold 4-page Next.js site",
        category: "deliverables",
        completed: true,
        blocked: false,
        blockedByAuditItemIds: [],
        blockedReason: null,
        provenance: "client_quoted",
      },
      {
        id: "chk-2",
        title: "Schedule launch & DNS cutover",
        category: "timeline",
        completed: false,
        blocked: true,
        blockedByAuditItemIds: ["a-high-missing"],
        blockedReason: "Target launch date is still To be confirmed",
        provenance: "to_be_confirmed",
      },
    ],
    readinessScore: calculateReadiness(auditItems),
  };

  return { ...base, ...overrides };
}

describe("Exporters (src/lib/exporters.ts)", () => {
  it("maps provenance enum values to human-readable tags", () => {
    expect(formatProvenanceLabel("client_quoted")).toBe("Client-Quoted");
    expect(formatProvenanceLabel("freelancer_clarified")).toBe(
      "Freelancer-Clarified"
    );
    expect(formatProvenanceLabel("to_be_confirmed")).toBe("To be confirmed");
  });

  it("sorts open questions High -> Medium -> Low and excludes dismissed/confirmed items", () => {
    const state = buildFixtureState();
    const open = getOpenQuestions(state);

    expect(open.map((q) => q.id)).toEqual([
      "a-high-missing",
      "a-medium-unclear",
      "a-low-unclear",
    ]);
    expect(open.some((q) => q.id === "a-dismissed-high")).toBe(false);
  });

  it("formats natural, deduplicated Email questions without robotic priority tags and supports tones", () => {
    const state = buildFixtureState();
    const email = formatEmailQuestions(state);

    expect(email).toContain("Hi there,");
    expect(email).toContain("Artisan Bakery Website Brief");
    expect(email).toContain("First, a few key details to lock scope:");
    expect(email).toContain("Helpful to confirm when you have a minute:");
    expect(email).toContain("1. What exact calendar date do you want to launch?");
    expect(email).toContain(
      "2. Will we deploy to Vercel or existing hosting?"
    );
    expect(email).toContain("3. Is the blog required for v1 or Phase 2?");
    expect(email).not.toMatch(/\[(HIGH|MEDIUM|LOW)(?:\s+PRIORITY)?\]/i);
    expect(email).not.toContain("Should this dismissed question appear?");
    expect(email).toContain("Best regards,");

    const directEmail = formatEmailQuestions(
      buildFixtureState({ clientName: "Maya" }),
      "direct"
    );
    expect(directEmail).toContain("Hi Maya,");
    expect(directEmail).toContain("Need before starting:");

    const formalEmail = formatEmailQuestions(state, "formal");
    expect(formalEmail).toContain("Hello,");
    expect(formalEmail).toContain("Key scope clarifications required:");

    // Deduplicate redundant timeline date questions
    const dupState = buildFixtureState({
      auditItems: [
        ...state.auditItems,
        {
          id: "dup-timeline",
          category: "timeline",
          title: "Launch Schedule",
          detail: "soon",
          status: "unclear",
          provenance: "to_be_confirmed",
          riskLevel: "high",
          riskRationale: "Vague timeline.",
          quoteSpan: null,
          clarifyingQuestion:
            "What exact calendar date do you need the first draft and final delivery by?",
          quickOptions: [],
          freelancerNote: null,
          dismissed: false,
        },
      ],
    });
    const dedupedEmail = formatEmailQuestions(dupState);
    expect(dedupedEmail).toContain("1. What exact calendar date do you want to launch?");
    expect(dedupedEmail).not.toContain("first draft and final delivery");

    const allClearState = buildFixtureState({
      auditItems: [state.auditItems[0]],
      readinessScore: calculateReadiness([state.auditItems[0]]),
    });
    const clearEmail = formatEmailQuestions(allClearState);
    expect(clearEmail).toContain("clear and confirmed");
  });

  it("formats clean WhatsApp questions ordered by risk without bracketed tags", () => {
    const state = buildFixtureState();
    const wa = formatWhatsAppQuestions(state);

    expect(wa).toContain("*Artisan Bakery Website Brief*");
    expect(wa).not.toMatch(/\[(HIGH|MEDIUM|LOW)\]/i);
    const highIdx = wa.indexOf("• What exact calendar date");
    const medIdx = wa.indexOf("• Will we deploy");
    const lowIdx = wa.indexOf("• Is the blog required");
    expect(highIdx).toBeGreaterThan(-1);
    expect(medIdx).toBeGreaterThan(highIdx);
    expect(lowIdx).toBeGreaterThan(medIdx);
    expect(wa).not.toContain("Should this dismissed question appear?");

    const directWa = formatWhatsAppQuestions(state, "direct");
    expect(directWa).toContain("1. What exact calendar date");

    const allClearState = buildFixtureState({
      auditItems: [state.auditItems[0]],
      readinessScore: calculateReadiness([state.auditItems[0]]),
    });
    expect(formatWhatsAppQuestions(allClearState)).toContain("ready to kick off");
  });

  it("formats full Markdown brief with provenance tags, 'To be confirmed' markers, checklist, and open questions", () => {
    const state = buildFixtureState();
    const md = formatMarkdownBrief(state);

    expect(md).toContain("# Artisan Bakery Website Brief");
    expect(md).toContain("**Domain:** Web Development");
    expect(md).toContain("**Scope Readiness:**");
    expect(md).toContain("Client-Quoted");
    expect(md).toContain("Freelancer-Clarified");
    expect(md).toContain("To be confirmed");
    expect(md).toContain("- **Timeline:** To be confirmed");
    expect(md).toContain("## Requirement Audit & Provenance");
    expect(md).toContain('Quote (Initial Request): "4 pages (Home, Menu, Order, Contact)"');
    expect(md).toContain("## Deliverables Checklist");
    expect(md).toContain("- [x] Scaffold 4-page Next.js site [Client-Quoted]");
    expect(md).toContain(
      "- [ ] Schedule launch & DNS cutover [To be confirmed] (BLOCKED: Target launch date is still To be confirmed)"
    );
    expect(md).toContain("## Open Client Questions");
    expect(md).toContain("What exact calendar date do you want to launch?");
  });

  it("formats clean Plain Text brief with all sections, checklist, and 'To be confirmed' markers", () => {
    const state = buildFixtureState();
    const txt = formatPlainTextBrief(state);

    expect(txt).toContain("ARTISAN BAKERY WEBSITE BRIEF");
    expect(txt).toContain("PROJECT BRIEF");
    expect(txt).toContain("Timeline: To be confirmed");
    expect(txt).toContain("REQUIREMENT PROVENANCE");
    expect(txt).toContain("Client-Quoted");
    expect(txt).toContain("Freelancer-Clarified");
    expect(txt).toContain("DELIVERABLES CHECKLIST");
    expect(txt).toContain("[x] Scaffold 4-page Next.js site");
    expect(txt).toContain("[BLOCKED:");
    expect(txt).toContain("OPEN CLIENT QUESTIONS");
    expect(txt).toContain("[HIGH] What exact calendar date do you want to launch?");
  });
});
