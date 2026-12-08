import { describe, expect, it } from "vitest";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import { getDomainTemplate } from "@/lib/data/domainTemplates";
import {
  formatEmailQuestions,
  formatMarkdownBrief,
  formatPlainTextBrief,
  formatWhatsAppQuestions,
} from "@/lib/utils/exporters";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import { BriefStateSchema, ReconcileResponseSchema } from "@/lib/core/schemas";

describe("Phase 0 Smoke Tests", () => {
  it("provides 3 sample presets and 4 domain templates", () => {
    expect(SAMPLE_PRESETS).toHaveLength(3);
    expect(getDomainTemplate("general").expectedDecisions.length).toBeGreaterThan(0);
    expect(getDomainTemplate("web_dev").expectedDecisions.length).toBeGreaterThan(0);
    expect(getDomainTemplate("ui_ux").expectedDecisions.length).toBeGreaterThan(0);
    expect(getDomainTemplate("content").expectedDecisions.length).toBeGreaterThan(0);
  });

  it("handles mock POST /api/audit and POST /api/reconcile contracts", async () => {
    const prevUseMock = process.env.USE_MOCK_AI;
    process.env.USE_MOCK_AI = "true";
    try {
      const preset = SAMPLE_PRESETS[0];
      const auditReq = new Request("http://localhost/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: preset.rawText, domain: preset.domain }),
      });
      const auditRes = await auditPost(auditReq);
      expect(auditRes.status).toBe(200);

      const auditJson = await auditRes.json();
      const state = BriefStateSchema.parse(auditJson);
      expect(state.messages).toHaveLength(1);
      expect(formatEmailQuestions(state).length).toBeGreaterThan(0);
      expect(formatWhatsAppQuestions(state).length).toBeGreaterThan(0);
      expect(formatMarkdownBrief(state)).toContain(state.briefSummary.projectTitle);
      expect(formatPlainTextBrief(state).length).toBeGreaterThan(0);

      const reconcileReq = new Request("http://localhost/api/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentState: state,
          replyText: preset.sampleFollowUpReply,
        }),
      });
      const reconcileRes = await reconcilePost(reconcileReq);
      expect(reconcileRes.status).toBe(200);

      const reconcileJson = await reconcileRes.json();
      const reconciled = ReconcileResponseSchema.parse(reconcileJson);
      expect(reconciled.updatedState.messages).toHaveLength(2);
    } finally {
      if (prevUseMock === undefined) {
        delete process.env.USE_MOCK_AI;
      } else {
        process.env.USE_MOCK_AI = prevUseMock;
      }
    }
  });
});
