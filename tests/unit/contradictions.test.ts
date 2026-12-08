import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import {
  contradictionsToAuditItems,
  detectContradictions,
} from "@/lib/core/contradictions";
import { STRESS_DEMO_PRESET } from "@/lib/data/samplePresets";
import {
  BriefStateSchema,
  type ClientMessage,
  ReconcileResponseSchema,
} from "@/lib/core/schemas";

function makeMessage(
  index: number,
  rawText: string,
  label = `Message #${index}`
): ClientMessage {
  return {
    id: `msg-${index}`,
    index,
    label,
    rawText,
    timestamp: new Date().toISOString(),
  };
}

describe("Deterministic Contradiction & Scope-Tension Detector", () => {
  it("detects conflicting dates inside a single message with exact verified spans", () => {
    const msg = makeMessage(
      0,
      "We need the site by next Friday, wait actually move launch to 28 June instead.",
      "Initial Request"
    );

    const flags = detectContradictions([msg]);
    const dateConflict = flags.find((f) => f.kind === "conflicting_dates");
    expect(dateConflict).toBeDefined();
    expect(dateConflict!.spanA.verified).toBe(true);
    expect(dateConflict!.spanB.verified).toBe(true);
    expect(
      msg.rawText.slice(dateConflict!.spanA.start, dateConflict!.spanA.end)
    ).toBe(dateConflict!.spanA.quote);
    expect(
      msg.rawText.slice(dateConflict!.spanB.start, dateConflict!.spanB.end)
    ).toBe(dateConflict!.spanB.quote);
  });

  it("detects tight-budget vs. complex-scope and rush-urgency vs. complex-scope tensions", () => {
    const msg = makeMessage(
      0,
      STRESS_DEMO_PRESET.rawText,
      "Initial Request"
    );

    const flags = detectContradictions([msg]);
    const kinds = flags.map((f) => f.kind);
    expect(kinds).toContain("conflicting_dates");
    expect(kinds).toContain("budget_scope_tension");
    expect(kinds).toContain("urgency_scope_tension");

    for (const flag of flags) {
      expect(
        msg.rawText.slice(flag.spanA.start, flag.spanA.end)
      ).toBe(flag.spanA.quote);
      expect(
        msg.rawText.slice(flag.spanB.start, flag.spanB.end)
      ).toBe(flag.spanB.quote);
    }

    const auditItems = contradictionsToAuditItems(flags, []);
    expect(auditItems.length).toBe(flags.length);
    expect(auditItems.every((i) => i.status === "unclear" && i.riskLevel === "high")).toBe(
      true
    );
  });

  it("detects cross-message deadline and numeric reversals between Initial Request and Client Reply #1", () => {
    const msg0 = makeMessage(
      0,
      "Need 4 pages launched by June 20 with a $1,200 budget.",
      "Initial Request"
    );
    const msg1 = makeMessage(
      1,
      "Actually make it 8 pages and launch by July 15 with $2,500 total.",
      "Client Reply #1"
    );

    const flags = detectContradictions([msg0, msg1]);
    const kinds = flags.map((f) => f.kind);
    expect(kinds).toContain("conflicting_dates");
    expect(kinds.filter((k) => k === "cross_message_reversal").length).toBe(2);

    for (const flag of flags) {
      const mA = flag.spanA.messageIndex === 0 ? msg0 : msg1;
      const mB = flag.spanB.messageIndex === 0 ? msg0 : msg1;
      expect(mA.rawText.slice(flag.spanA.start, flag.spanA.end)).toBe(
        flag.spanA.quote
      );
      expect(mB.rawText.slice(flag.spanB.start, flag.spanB.end)).toBe(
        flag.spanB.quote
      );
    }
  });

  it("does not emit false positives on clean, single-deadline requests", () => {
    const cleanMsg = makeMessage(
      0,
      "Build a 4-page informational website for our bakery with launch on June 20.",
      "Initial Request"
    );
    expect(detectContradictions([cleanMsg])).toHaveLength(0);
  });

  describe("API Integration in Mock Mode", () => {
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
    });

    it("surfaces contradiction AuditItems through POST /api/audit and POST /api/reconcile", async () => {
      const auditRes = await auditPost(
        new Request("http://localhost/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawText: STRESS_DEMO_PRESET.rawText,
            domain: STRESS_DEMO_PRESET.domain,
          }),
        })
      );
      expect(auditRes.status).toBe(200);
      const state = BriefStateSchema.parse(await auditRes.json());
      expect(state.auditItems.some((i) => i.id.startsWith("conflict-"))).toBe(
        true
      );

      const recRes = await reconcilePost(
        new Request("http://localhost/api/reconcile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentState: state,
            replyText: STRESS_DEMO_PRESET.sampleFollowUpReply,
          }),
        })
      );
      expect(recRes.status).toBe(200);
      const reconciled = ReconcileResponseSchema.parse(await recRes.json());
      expect(reconciled.updatedState.messages).toHaveLength(2);
    });
  });
});
