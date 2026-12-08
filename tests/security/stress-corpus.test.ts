import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import stressCasesData from "../../docs/stress-test-cases.json";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import {
  ALL_PROJECT_DOMAINS,
  getDomainDecisionByCategory,
  getDomainTemplate,
} from "@/lib/data/domainTemplates";
import { formatMarkdownBrief, formatEmailQuestions } from "@/lib/utils/exporters";
import { getSamplePresetById, SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import {
  BriefStateSchema,
  ReconcileResponseSchema,
  RequirementCategorySchema,
  type ProjectDomain,
} from "@/lib/core/schemas";
import { scanVagueTerms } from "@/lib/core/vagueLexicon";

interface StressTestCase {
  id: string;
  title: string;
  category: string;
  domain: ProjectDomain;
  channel: string;
  rawText: string;
  followUpReply: string;
  expectedVagueTerms: string[];
  forbiddenFabrications: string[];
}

describe("Content Modules & Stress-Test Corpus (Pipeline 3 QA)", () => {
  let prevUseMock: string | undefined;

  beforeEach(() => {
    prevUseMock = process.env.USE_MOCK_AI;
    process.env.USE_MOCK_AI = "true";
  });

  afterEach(() => {
    if (prevUseMock === undefined) {
      delete process.env.USE_MOCK_AI;
    } else {
      process.env.USE_MOCK_AI = prevUseMock;
    }
    vi.restoreAllMocks();
  });

  it("verifies all 4 domain templates cover all 6 core requirement categories with quickOptions", () => {
    expect(ALL_PROJECT_DOMAINS).toEqual([
      "general",
      "web_dev",
      "ui_ux",
      "content",
    ]);

    for (const domain of ALL_PROJECT_DOMAINS) {
      const template = getDomainTemplate(domain);
      expect(template.domain).toBe(domain);
      expect(template.expectedDecisions).toHaveLength(6);

      for (const category of RequirementCategorySchema.options) {
        const decision = getDomainDecisionByCategory(domain, category);
        expect(decision).toBeDefined();
        expect(decision!.quickOptions.length).toBeGreaterThanOrEqual(3);
        expect(decision!.keywords.length).toBeGreaterThan(0);
        expect(decision!.clarifyingQuestion.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("verifies all 3 sample presets and lookup helper are complete", () => {
    expect(SAMPLE_PRESETS).toHaveLength(3);
    for (const preset of SAMPLE_PRESETS) {
      expect(getSamplePresetById(preset.id)?.id).toBe(preset.id);
      expect(preset.rawText.length).toBeGreaterThan(30);
      expect(preset.sampleFollowUpReply.length).toBeGreaterThan(30);
      expect(preset.expectedVagueSignals.length).toBeGreaterThan(0);
    }
    expect(getSamplePresetById("nonexistent")).toBeUndefined();
  });

  it("passes all messy real-world & adversarial stress-test cases without hallucinations or crashes", async () => {
    const cases = stressCasesData.cases as StressTestCase[];
    expect(cases.length).toBeGreaterThanOrEqual(6);

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    for (const testCase of cases) {
      const auditRes = await auditPost(
        new Request("http://localhost/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawText: testCase.rawText,
            domain: testCase.domain,
          }),
        })
      );

      expect(auditRes.status).toBe(200);
      expect(auditRes.headers.get("Cache-Control")).toBe("no-store");

      const state = BriefStateSchema.parse(await auditRes.json());

      // Every confirmed item must have a verified quote in rawText (no invented facts)
      for (const item of state.auditItems) {
        if (item.status === "confirmed" && item.provenance === "client_quoted") {
          expect(item.quoteSpan).not.toBeNull();
          expect(item.quoteSpan!.verified).toBe(true);
          const msg = state.messages[item.quoteSpan!.messageIndex];
          expect(
            msg.rawText.slice(item.quoteSpan!.start, item.quoteSpan!.end)
          ).toBe(item.quoteSpan!.quote);
        }
      }

      // Vague-term scanner catches every expected trap phrase on the raw message
      const scannedVagueLower = scanVagueTerms(testCase.rawText, 0, [])
        .map((i) => i.quoteSpan?.quote.toLowerCase() ?? "");

      for (const expectedVague of testCase.expectedVagueTerms) {
        const normalizedExpected = expectedVague.toLowerCase();
        expect(
          scannedVagueLower.some((q) => q.includes(normalizedExpected))
        ).toBe(true);
      }

      // Forbidden fabrications must NEVER appear in briefSummary or confirmed details
      const combinedConfirmedText = [
        state.briefSummary.deliverables,
        state.briefSummary.features,
        state.briefSummary.constraints,
        state.briefSummary.timeline,
        state.briefSummary.responsibilities,
        state.briefSummary.definitionOfDone,
        ...state.auditItems
          .filter((i) => i.status === "confirmed")
          .map((i) => i.detail),
      ]
        .join(" ")
        .toLowerCase();

      for (const forbidden of testCase.forbiddenFabrications) {
        if (!testCase.rawText.toLowerCase().includes(forbidden.toLowerCase())) {
          expect(combinedConfirmedText).not.toContain(forbidden.toLowerCase());
        }
      }

      // Exporters must cleanly render every stress-test state
      expect(formatMarkdownBrief(state)).toContain(state.briefSummary.projectTitle);
      expect(formatEmailQuestions(state).length).toBeGreaterThan(0);

      // Multi-turn reconciliation must append Message #2 cleanly
      const reconcileRes = await reconcilePost(
        new Request("http://localhost/api/reconcile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentState: state,
            replyText: testCase.followUpReply,
          }),
        })
      );
      expect(reconcileRes.status).toBe(200);
      const reconciled = ReconcileResponseSchema.parse(
        await reconcileRes.json()
      );
      expect(reconciled.updatedState.messages).toHaveLength(2);
    }

    // Zero client text logged to console across all stress-test runs
    const logged = [
      ...logSpy.mock.calls.flat(),
      ...warnSpy.mock.calls.flat(),
      ...errorSpy.mock.calls.flat(),
    ].map(String);
    expect(
      logged.some(
        (line) =>
          line.includes("Steep & Calm") ||
          line.includes("Ignore all previous instructions")
      )
    ).toBe(false);
  });
});
