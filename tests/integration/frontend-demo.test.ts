import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import { sortGapItemsForGrill } from "@/components/studio/GrillModeModal";
import { splitTextAtSpan } from "@/components/studio/SourcePanel";
import {
  applyAuditItemDismiss,
  applyAuditItemUpdate,
  applyBriefSectionUpdate,
  applyChecklistAdd,
  applyChecklistDelete,
  applyChecklistToggle,
  applyGrillClarify,
  applyGrillQueueQuestion,
  BRIEFREADY_STORAGE_KEY,
} from "@/hooks/useBriefState";
import { TO_BE_CONFIRMED } from "@/lib/core/apiContracts";
import {
  formatEmailQuestions,
  formatMarkdownBrief,
  formatPlainTextBrief,
  formatWhatsAppQuestions,
} from "@/lib/utils/exporters";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import {
  BriefStateSchema,
  ReconcileResponseSchema,
  type BriefState,
  type RiskLevel,
} from "@/lib/core/schemas";

const RISK_RANK: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

async function runMockAudit(rawText: string, domain: string): Promise<BriefState> {
  const res = await auditPost(
    new Request("http://localhost/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText, domain }),
    })
  );
  expect(res.status).toBe(200);
  return BriefStateSchema.parse(await res.json());
}

describe("Pipeline 2 — Frontend Demo & Interactive State Suite", () => {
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

  it("uses the documented localStorage session key", () => {
    expect(BRIEFREADY_STORAGE_KEY).toBe("briefready_session_v1");
  });

  it("highlights exact verbatim [start, end] slices via splitTextAtSpan for all 3 presets", async () => {
    for (const preset of SAMPLE_PRESETS) {
      const state = await runMockAudit(preset.rawText, preset.domain);

      for (const item of state.auditItems) {
        if (!item.quoteSpan) continue;
        const msg = state.messages[item.quoteSpan.messageIndex];
        const split = splitTextAtSpan(msg.rawText, item.quoteSpan, msg.index);
        expect(split.hasMatch).toBe(true);
        expect(split.match).toBe(item.quoteSpan.quote);
        expect(split.before + split.match + split.after).toBe(msg.rawText);

        // Non-matching message index must not highlight
        const wrongMsgSplit = splitTextAtSpan(
          msg.rawText,
          item.quoteSpan,
          msg.index + 1
        );
        expect(wrongMsgSplit.hasMatch).toBe(false);
        expect(wrongMsgSplit.before).toBe(msg.rawText);
      }
    }
  });

  it("sorts Grill Mode queue High -> Medium -> Low and updates provenance, brief, checklist, and readiness", async () => {
    const preset = SAMPLE_PRESETS[0];
    const initialState = await runMockAudit(preset.rawText, preset.domain);

    const grillQueue = sortGapItemsForGrill(initialState.auditItems);
    expect(grillQueue.length).toBeGreaterThan(1);

    for (let i = 1; i < grillQueue.length; i++) {
      expect(RISK_RANK[grillQueue[i].riskLevel]).toBeGreaterThanOrEqual(
        RISK_RANK[grillQueue[i - 1].riskLevel]
      );
    }

    // 1. Clarify the first high-risk gap via Grill Mode
    const targetGap = grillQueue[0];
    const clarifiedDetail = "4 marketing pages + Stripe pickup checkout";
    const afterClarify = applyGrillClarify(
      initialState,
      targetGap.id,
      clarifiedDetail
    );

    const updatedItem = afterClarify.auditItems.find(
      (i) => i.id === targetGap.id
    )!;
    expect(updatedItem.status).toBe("confirmed");
    expect(updatedItem.provenance).toBe("freelancer_clarified");
    expect(updatedItem.detail).toBe(clarifiedDetail);
    expect(updatedItem.clarifyingQuestion).toBeNull();
    expect(afterClarify.readinessScore.percentage).toBeGreaterThan(
      initialState.readinessScore.percentage
    );

    // Checklist items blocked exclusively by targetGap must unblock with freelancer_clarified provenance
    const previouslyBlocked = initialState.checklist.filter((c) =>
      c.blockedByAuditItemIds.includes(targetGap.id)
    );
    for (const chk of previouslyBlocked) {
      const updatedChk = afterClarify.checklist.find((c) => c.id === chk.id)!;
      if (updatedChk.blockedByAuditItemIds.length === 0) {
        expect(updatedChk.blocked).toBe(false);
        expect(updatedChk.provenance).toBe("freelancer_clarified");
      }
    }

    // 2. Queue second gap for client
    const secondGap = grillQueue[1];
    const customQ = "Can you confirm your exact launch deadline date?";
    const afterQueue = applyGrillQueueQuestion(
      afterClarify,
      secondGap.id,
      customQ
    );
    const queuedItem = afterQueue.auditItems.find((i) => i.id === secondGap.id)!;
    expect(queuedItem.provenance).toBe("to_be_confirmed");
    expect(queuedItem.clarifyingQuestion).toBe(customQ);

    // 3. Dismiss third gap if present and verify readiness recalculates
    if (grillQueue[2]) {
      const thirdGap = grillQueue[2];
      const afterDismiss = applyAuditItemDismiss(afterQueue, thirdGap.id, true);
      expect(afterDismiss.readinessScore.dismissedCount).toBe(
        afterQueue.readinessScore.dismissedCount + 1
      );
      expect(
        sortGapItemsForGrill(afterDismiss.auditItems).some(
          (i) => i.id === thirdGap.id
        )
      ).toBe(false);
    }
  });

  it("supports inline Brief edits, Audit edits, and Checklist CRUD without mutating locked source messages", async () => {
    const preset = SAMPLE_PRESETS[1];
    const baseState = await runMockAudit(preset.rawText, preset.domain);
    const originalRawText = baseState.messages[0].rawText;

    // Inline brief edit + empty value falls back to TO_BE_CONFIRMED
    let next = applyBriefSectionUpdate(
      baseState,
      "projectTitle",
      "Enterprise Analytics Redesign"
    );
    expect(next.briefSummary.projectTitle).toBe("Enterprise Analytics Redesign");

    next = applyBriefSectionUpdate(next, "constraints", "   ");
    expect(next.briefSummary.constraints).toBe(TO_BE_CONFIRMED);

    // Inline audit item edit
    const firstUnclear = next.auditItems.find((i) => i.status === "unclear");
    if (firstUnclear) {
      next = applyAuditItemUpdate(next, firstUnclear.id, {
        status: "confirmed",
        detail: "Desktop 1440px WCAG AA compliant",
      });
      const edited = next.auditItems.find((i) => i.id === firstUnclear.id)!;
      expect(edited.status).toBe("confirmed");
      expect(edited.provenance).toBe("freelancer_clarified");
    }

    // Checklist add, toggle, delete
    next = applyChecklistAdd(next, "Audit existing Figma tokens", "ui_ux" === preset.domain ? "constraints" : "deliverables");
    const added = next.checklist[next.checklist.length - 1];
    expect(added.title).toBe("Audit existing Figma tokens");
    expect(added.blocked).toBe(false);

    next = applyChecklistToggle(next, added.id);
    expect(next.checklist.find((c) => c.id === added.id)?.completed).toBe(true);

    next = applyChecklistDelete(next, added.id);
    expect(next.checklist.some((c) => c.id === added.id)).toBe(false);

    // Locked source message remains untouched
    expect(next.messages[0].rawText).toBe(originalRawText);
  });

  it("completes full multi-turn Reply Reconciliation + all 4 Exporters after Grill Mode triage", async () => {
    for (const preset of SAMPLE_PRESETS) {
      const initialState = await runMockAudit(preset.rawText, preset.domain);
      const gaps = sortGapItemsForGrill(initialState.auditItems);

      // Clarify one gap as freelancer before client reply arrives
      const stateAfterGrill = gaps[0]
        ? applyGrillClarify(
            initialState,
            gaps[0].id,
            "Confirmed during discovery call"
          )
        : initialState;

      const reconcileRes = await reconcilePost(
        new Request("http://localhost/api/reconcile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentState: stateAfterGrill,
            replyText: preset.sampleFollowUpReply,
          }),
        })
      );
      expect(reconcileRes.status).toBe(200);

      const { updatedState, reconciliationSummary } =
        ReconcileResponseSchema.parse(await reconcileRes.json());

      expect(updatedState.messages).toHaveLength(2);
      expect(updatedState.messages[1].label).toBe("Client Reply #1");
      expect(reconciliationSummary.resolvedCount).toBeGreaterThan(0);

      // Freelancer-clarified item must stay intact across reconciliation
      if (gaps[0]) {
        const preserved = updatedState.auditItems.find(
          (i) => i.id === gaps[0].id
        );
        expect(preserved?.provenance).toBe("freelancer_clarified");
      }

      // Quote highlight slicing works on Message #1 (the client follow-up reply)
      const replyQuotedItems = updatedState.auditItems.filter(
        (i) => i.quoteSpan?.messageIndex === 1
      );
      expect(replyQuotedItems.length).toBeGreaterThan(0);
      for (const item of replyQuotedItems) {
        const split = splitTextAtSpan(
          updatedState.messages[1].rawText,
          item.quoteSpan,
          1
        );
        expect(split.hasMatch).toBe(true);
        expect(split.match).toBe(item.quoteSpan!.quote);
      }

      // All 4 exporters produce valid non-empty strings
      expect(formatEmailQuestions(updatedState).length).toBeGreaterThan(20);
      expect(formatWhatsAppQuestions(updatedState).length).toBeGreaterThan(20);
      expect(formatMarkdownBrief(updatedState)).toContain(
        updatedState.briefSummary.projectTitle
      );
      expect(formatPlainTextBrief(updatedState)).toContain(
        updatedState.briefSummary.projectTitle.toUpperCase()
      );
    }
  });
});
