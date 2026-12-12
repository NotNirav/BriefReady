import { beforeEach, describe, expect, it } from "vitest";
import { buildMockAuditState } from "@/lib/ai/mockResponses";
import {
  applyClientSignOffToState,
  computeBriefDigest,
  decodeSignOffPayloadHash,
  decodeSignOffReceiptHash,
  encodeSignOffPayloadHash,
  encodeSignOffReceiptHash,
  sanitizeBriefForClient,
  type SignOffSessionRecord,
} from "@/lib/core/signoff";
import type { BriefState } from "@/lib/core/schemas";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import {
  clearMemorySignOffStoreForTests,
  createSignOffSession,
  getSignOffSession,
  isValidSignOffToken,
} from "@/lib/storage/signoffStore";

describe("Client Sign-Off Core, SHA-256 Digest & TTL Store", () => {
  beforeEach(() => {
    clearMemorySignOffStoreForTests();
  });

  it("computes deterministic SHA-256 digests and detects any post-approval scope edit", async () => {
    const state = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );

    const d1 = await computeBriefDigest(state);
    const withNewTimestamp: BriefState = {
      ...state,
      updatedAt: "2099-01-01T00:00:00.000Z",
    };
    const d2 = await computeBriefDigest(withNewTimestamp);
    expect(d1).toHaveLength(64);
    expect(d1).toBe(d2);

    const edited = {
      ...state,
      briefSummary: {
        ...state.briefSummary,
        timeline: "July 30",
      },
    };
    const d3 = await computeBriefDigest(edited);
    expect(d3).not.toBe(d1);
  });

  it("redacts private freelancerNote fields and optionally riskRationale from client payloads", () => {
    const base = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );
    const withNote = {
      ...base,
      auditItems: base.auditItems.map((item, idx) =>
        idx === 0
          ? { ...item, freelancerNote: "PRIVATE_MARGIN_WARNING" }
          : item
      ),
    };

    const clientSafe = sanitizeBriefForClient(withNote, {
      includeRiskRationale: false,
    });
    expect(
      clientSafe.auditItems.every((item) => item.freelancerNote === null)
    ).toBe(true);
    expect(JSON.stringify(clientSafe)).not.toContain("PRIVATE_MARGIN_WARNING");
    expect(clientSafe.auditItems[0].riskRationale).toBe(
      "Requires confirmation before project kickoff."
    );
  });

  it("round-trips #payload= and #signoff-receipt= hashes safely", async () => {
    const brief = sanitizeBriefForClient(
      buildMockAuditState(SAMPLE_PRESETS[1].rawText, SAMPLE_PRESETS[1].domain)
    );
    const digest = await computeBriefDigest(brief);
    const now = new Date().toISOString();
    const expires = new Date(Date.now() + 86_400_000).toISOString();
    const session: SignOffSessionRecord = {
      token: "abcdefghijklmnop_1234",
      briefDigest: digest,
      createdAt: now,
      expiresAt: expires,
      status: "pending",
      greeting: "Please review!",
      brief,
      response: null,
    };

    const payloadHash = encodeSignOffPayloadHash(session);
    const decodedPayload = decodeSignOffPayloadHash(payloadHash);
    expect(decodedPayload.ok).toBe(true);
    if (decodedPayload.ok) {
      expect(decodedPayload.session.token).toBe(session.token);
      expect(decodedPayload.session.briefDigest).toBe(digest);
    }

    const receiptHash = encodeSignOffReceiptHash({
      token: session.token,
      briefId: brief.id,
      briefDigest: digest,
      createdAt: now,
      expiresAt: expires,
      response: {
        clientName: "Ananya Rao",
        clientEmail: "ananya@acme.io",
        decision: "approved",
        clientNote: "Approved for kickoff.",
        answers: [],
        briefDigest: digest,
        respondedAt: now,
      },
    });

    const decodedReceipt = decodeSignOffReceiptHash(
      `https://brief-ready-three-mocha.vercel.app/dashboard${receiptHash}`
    );
    expect(decodedReceipt.ok).toBe(true);
    if (decodedReceipt.ok) {
      expect(decodedReceipt.receipt.response.clientName).toBe("Ananya Rao");
      expect(decodedReceipt.receipt.response.decision).toBe("approved");
    }
  });

  it("merges signed client answers with verified quoteSpans, unblocks checklist rows, and stamps digest", async () => {
    const initial = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );
    const openItem = initial.auditItems.find(
      (i) => !i.dismissed && i.status !== "confirmed"
    );
    expect(openItem).toBeDefined();

    const digest = await computeBriefDigest(initial);
    const now = new Date().toISOString();
    const { updatedState, resolvedCount } = await applyClientSignOffToState(
      initial,
      {
        clientName: "Rohan Mehta",
        clientEmail: "rohan@bakery.co",
        decision: "approved",
        clientNote: "Looks solid!",
        answers: [
          {
            auditItemId: openItem!.id,
            answer: "Launch confirmed for June 20 with 4 core pages",
          },
        ],
        briefDigest: digest,
        respondedAt: now,
      },
      {
        token: "token_valid_12345678",
        reviewUrl: "/review/token_valid_12345678",
        createdAt: now,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      }
    );

    expect(resolvedCount).toBe(1);
    expect(updatedState.signOff?.status).toBe("approved");
    expect(updatedState.signOff?.clientName).toBe("Rohan Mehta");
    expect(updatedState.messages).toHaveLength(2);

    const updatedItem = updatedState.auditItems.find(
      (i) => i.id === openItem!.id
    );
    expect(updatedItem?.status).toBe("confirmed");
    expect(updatedItem?.provenance).toBe("client_quoted");
    expect(updatedItem?.quoteSpan?.verified).toBe(true);
    expect(updatedItem?.quoteSpan?.messageIndex).toBe(1);

    const recomputed = await computeBriefDigest(updatedState);
    expect(recomputed).toBe(updatedState.signOff?.briefDigest);
  });

  it("enforces token validation and TTL expiration in the ephemeral store", async () => {
    expect(isValidSignOffToken("bad")).toBe(false);
    expect(isValidSignOffToken("../etc/passwd")).toBe(false);
    expect(isValidSignOffToken("validToken_0123456789")).toBe(true);

    const brief = sanitizeBriefForClient(
      buildMockAuditState(SAMPLE_PRESETS[2].rawText, SAMPLE_PRESETS[2].domain)
    );
    const digest = await computeBriefDigest(brief);
    const token = "validToken_0123456789";

    await createSignOffSession(
      {
        token,
        briefDigest: digest,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() - 1000).toISOString(),
        status: "pending",
        greeting: "",
        brief,
        response: null,
      },
      0
    );

    const expired = await getSignOffSession(token);
    expect(expired).toBeNull();
  });
});
