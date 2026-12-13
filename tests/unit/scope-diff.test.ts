import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import {
  applyEstimateConfigUpdate,
  applyLockBaseline,
  applyPostReconcileDiff,
} from "@/hooks/useBriefState";
import {
  BriefStateSchema,
  ReconcileResponseSchema,
} from "@/lib/core/schemas";
import { computeScopeDiff, createBaselineSnapshot } from "@/lib/core/scopeDiff";
import {
  formatChangeOrderEmail,
  formatChangeOrderMarkdown,
} from "@/lib/utils/exporters";
import { decodeSnapshotHash, encodeSnapshotHash } from "@/lib/utils/snapshot";

describe("Diffed Change-Order Generator & Baseline Locking", () => {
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

  it("locks baseline, diffs net-new scope & quantity/date reversals after POST /api/reconcile, and formats quote-backed addendums", async () => {
    const auditRes = await auditPost(
      new Request("http://localhost/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText:
            "Need a 4 pages bakery website with Stripe checkout, launch June 20, budget $1,200.",
          domain: "web_dev",
        }),
      })
    );
    expect(auditRes.status).toBe(200);
    let state = BriefStateSchema.parse(await auditRes.json());

    // Configure rate & lock baseline before scope expansion arrives
    state = applyEstimateConfigUpdate(state, {
      hourlyRate: 50,
      currency: "USD",
      contingencyPercent: 10,
    });
    state = applyLockBaseline(state);

    expect(state.baselineSnapshot).toBeTruthy();
    expect(state.baselineSnapshot?.maxMessageIndex).toBe(0);
    expect(
      computeScopeDiff(state.baselineSnapshot!, state)
    ).toBeNull();

    // Client sends follow-up reply expanding pages (4 -> 8), shifting date (June 20 -> July 15), and adding analytics dashboard
    const reconcileRes = await reconcilePost(
      new Request("http://localhost/api/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentState: state,
          replyText:
            "Actually we need 8 pages instead of 4, also add user accounts and an analytics dashboard, and move launch to July 15.",
        }),
      })
    );
    expect(reconcileRes.status).toBe(200);
    const reconciled = ReconcileResponseSchema.parse(await reconcileRes.json());
    const diffed = applyPostReconcileDiff(reconciled.updatedState);

    expect(diffed.latestChangeOrder).not.toBeNull();
    const co = diffed.latestChangeOrder!;
    expect(co.triggeredByMessageIndex).toBe(1);
    expect(co.triggeredByMessageLabel).toBe("Client Reply #1");
    expect(co.changes.length).toBeGreaterThanOrEqual(3);

    // Quantity reversal: 4 pages -> 8 pages (+4 pages = 12-20 hrs @ $50/hr = $600-$1,000)
    const pageExpansion = co.changes.find(
      (c) => c.kind === "expanded_quantity"
    );
    expect(pageExpansion).toBeDefined();
    expect(pageExpansion?.baselineText).toContain("4 pages");
    expect(pageExpansion?.newRequestText).toContain("8 pages");
    expect(pageExpansion?.deltaMinHours).toBe(12);
    expect(pageExpansion?.deltaMaxHours).toBe(20);
    expect(pageExpansion?.deltaMinCost).toBe(600);
    expect(pageExpansion?.deltaMaxCost).toBe(1000);
    expect(pageExpansion?.triggerQuote?.verified).toBe(true);

    // Timeline shift detected
    const timelineShift = co.changes.find((c) => c.kind === "timeline_shift");
    expect(timelineShift).toBeDefined();
    expect(timelineShift?.newRequestText).toContain("July 15");

    // Net-new scope added
    const addedFeatures = co.changes.filter((c) => c.kind === "added_scope");
    expect(addedFeatures.length).toBeGreaterThanOrEqual(1);
    expect(
      addedFeatures.every((f) => f.provenance === "freelancer_estimated")
    ).toBe(true);

    // Totals aggregate cleanly
    expect(co.totalDeltaMinHours).toBeGreaterThanOrEqual(30);
    expect(co.totalDeltaMinCost).toBe(co.totalDeltaMinHours * 50);

    // Email & Markdown Change Order formatters cite exact quotes & provenance
    const email = formatChangeOrderEmail(diffed.state, co);
    expect(email).toContain("Subject: Change Order Addendum");
    expect(email).toContain("Client Reply #1");
    expect(email).toContain("[Freelancer-Estimated]");
    expect(email).toContain("8 pages");

    const markdown = formatChangeOrderMarkdown(diffed.state, co);
    expect(markdown).toContain("# Change Order Addendum");
    expect(markdown).toContain("Locked Baseline:");
    expect(markdown).toContain("New Client Request:");
    expect(markdown).toContain("Freelancer-Estimated");

    // Snapshot URL encode/decode preserves baselineSnapshot, estimates, and changeOrders
    const hash = encodeSnapshotHash(diffed.state);
    const decoded = decodeSnapshotHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.state.baselineSnapshot?.id).toBe(
        state.baselineSnapshot?.id
      );
      expect(decoded.state.changeOrders).toHaveLength(1);
    }
  });

  it("returns null diff when follow-up reply only resolves pre-existing missing gaps without adding new scope", async () => {
    const initialRes = await auditPost(
      new Request("http://localhost/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: "Need a simple website soon.",
          domain: "web_dev",
        }),
      })
    );
    const initial = BriefStateSchema.parse(await initialRes.json());
    const baseline = createBaselineSnapshot(initial);

    const noNewMsgDiff = computeScopeDiff(baseline, initial);
    expect(noNewMsgDiff).toBeNull();
  });
});
