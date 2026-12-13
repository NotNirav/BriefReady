import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as ingest } from "@/app/api/ingest/route";
import { POST as audit } from "@/app/api/audit/route";
import { POST as reconcile } from "@/app/api/reconcile/route";
import { buildMockAuditState } from "@/lib/ai/mockResponses";
import { IngestResultSchema } from "@/lib/core/mediaContracts";
import { BriefStateSchema, ReconcileResponseSchema } from "@/lib/core/schemas";
import { consumePendingAudit, savePendingAudit } from "@/lib/utils/pendingAudit";
import { composeMessage } from "@/hooks/useAttachment";

const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", async importOriginal => ({
  ...await importOriginal<typeof import("@google/genai")>(),
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

function request(path: string, body: BodyInit) {
  return new Request("http://localhost/api/" + path, { method: "POST", body });
}

describe("Multipart intake → verified studio sources", () => {
  beforeEach(() => {
    vi.stubEnv("USE_MOCK_AI", "true");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    generateContent.mockReset();
  });

  it("keeps visual observations and file bytes out of Gemini audit and reply prompts", async () => {
    vi.stubEnv("USE_MOCK_AI", "false");
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    const template = buildMockAuditState("Build a site.", "general");
    const quote = "Launch in June.";
    const observation = "Unquoted blue button";
    const rawItem = { ...template.auditItems[0], quote, detail: quote };
    const gap = { ...rawItem, id: "gap", status: "missing", quote: null };
    const model = (data: unknown) => ({ text: JSON.stringify(data) });
    generateContent
      .mockResolvedValueOnce(model({
        segments: [{ text: quote }], warnings: [], visualObservations: [observation],
      }))
      .mockResolvedValueOnce(model({
        auditItems: [rawItem, gap], briefSummary: template.briefSummary,
      }))
      .mockResolvedValueOnce(model({
        resolvedItems: [{ itemId: "gap", quote, detail: quote }],
        updatedBriefSummary: template.briefSummary,
      }));
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array([255, 216, 255])], { type: "image/jpeg" }), "screen.jpg");
    const result = await ingest(request("ingest", form));
    const { rawText, mediaMetadata } = IngestResultSchema.parse(await result.json());
    expect(generateContent.mock.calls[0][0].contents[0].parts[1]).toEqual({
      inlineData: { mimeType: "image/jpeg", data: "/9j/" },
    });
    const audited = await audit(request("audit", JSON.stringify({ rawText, mediaMetadata })));
    const currentState = BriefStateSchema.parse(await audited.json());
    expect(currentState.auditItems[0].quoteSpan?.mediaAnchor).toEqual({ excerpt: quote });
    const reconciled = await reconcile(request("reconcile", JSON.stringify({
      currentState, replyText: rawText, mediaMetadata,
    })));
    const { updatedState } = ReconcileResponseSchema.parse(await reconciled.json());
    expect(updatedState.auditItems.find(i => i.id === "gap")?.quoteSpan).toMatchObject({
      messageIndex: 1, verified: true, mediaAnchor: { excerpt: quote },
    });
    for (const [params] of generateContent.mock.calls.slice(1)) {
      expect(params.contents).toContain("Screenshot OCR");
      expect(JSON.stringify(params)).not.toContain(observation);
      expect(JSON.stringify(params)).not.toContain("/9j/");
    }
  });

  it.each([
    ["audio", "note.ogg", "audio/ogg", "OggS"],
    ["pdf", "scope.pdf", "application/pdf", "%PDF-1.7"],
    ["image", "app.png", "image/png", "\x89PNG\r\n\x1a\n"],
  ])("audits and reconciles %s with exact source locations", async (kind, name, type, signature) => {
    const form = new FormData();
    form.set("file", new Blob([Uint8Array.from(Buffer.from(signature + "BINARY_CANARY", "latin1"))], { type }), name);
    const response = await ingest(request("ingest", form));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const payload = await response.json();
    expect(JSON.stringify(payload)).not.toContain("BINARY_CANARY");
    const source = IngestResultSchema.parse(payload);
    expect(source.mediaKind).toBe(kind);
    expect(source.warnings[0]).toContain("Demo");
    if (kind === "image") {
      expect(source.mediaMetadata.visualObservations?.length).toBeGreaterThan(0);
      expect(source.rawText).not.toContain("blue button");
    }

    const result = await audit(request("audit", JSON.stringify({
      rawText: source.rawText, domain: "web_dev", mediaMetadata: source.mediaMetadata,
    })));
    expect(result.status).toBe(200);
    const state = BriefStateSchema.parse(await result.json());
    expect(state.messages[0].mediaMetadata).toEqual(source.mediaMetadata);
    const confirmed = state.auditItems.filter(i => i.status === "confirmed");
    expect(confirmed.length).toBeGreaterThan(0);
    for (const item of confirmed) {
      const span = item.quoteSpan!;
      expect(span.verified).toBe(true);
      expect(source.rawText.slice(span.start, span.end)).toBe(span.quote);
    }
    for (const { quoteSpan: span } of state.auditItems) {
      if (!span) continue;
      const anchor = source.mediaAnchors.find(a => a.start < span.end && a.end > span.start)!;
      if (kind === "audio") expect(span.mediaAnchor?.audioStartSec).toBe(anchor.audioStartSec);
      if (kind === "pdf") expect(span.mediaAnchor?.pageNumber).toBe(anchor.pageNumber);
      if (kind === "image") expect(span.mediaAnchor?.excerpt).toBe(span.quote);
    }

    const reply = await reconcile(request("reconcile", JSON.stringify({
      currentState: buildMockAuditState("Build a site.", "web_dev"),
      replyText: source.rawText, mediaMetadata: source.mediaMetadata,
    })));
    expect(reply.status).toBe(200);
    const { updatedState } = ReconcileResponseSchema.parse(await reply.json());
    expect(updatedState.messages[1].mediaMetadata).toEqual(source.mediaMetadata);
    expect(updatedState.auditItems.some(i => i.status === "confirmed" &&
      i.quoteSpan?.messageIndex === 1 && i.quoteSpan.mediaAnchor)).toBe(true);

    let stored = "";
    vi.stubGlobal("window", { sessionStorage: {
      setItem: (_key: string, value: string) => { stored = value; },
      getItem: () => stored, removeItem: () => { stored = ""; },
    } });
    expect(savePendingAudit({ rawText: "See below", domain: "general", attachment: source })).toBe(true);
    const pending = consumePendingAudit()!;
    const message = composeMessage(pending.rawText, pending.attachment);
    expect(message.rawText.slice(message.mediaMetadata!.anchors[0].start)).toBe(source.rawText);
    expect(consumePendingAudit()).toBeNull();
  });
});
