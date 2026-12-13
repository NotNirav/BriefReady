import { describe, expect, it, vi } from "vitest";
import { composeMessage } from "@/hooks/useAttachment";
import { GeminiParseError, type GeminiGenerateFn } from "@/lib/ai/geminiClient";
import { buildMockAuditState, buildMockIngestResult } from "@/lib/ai/mockResponses";
import {
  buildIngestResult, NoReadableTextError, runMultimodalIngest,
} from "@/lib/ai/multimodalIngest";
import { matchesMagicBytes } from "@/lib/core/mediaContracts";
import { AuditRequestSchema, BriefStateSchema } from "@/lib/core/schemas";
import { verifyAuditItems } from "@/lib/core/verifier";
import { decodeSnapshotHash, encodeSnapshotHash, serializeBriefJson } from "@/lib/utils/snapshot";

const audio = { type: "audio/ogg", name: "note.ogg" };
const pdf = { type: "application/pdf", name: "spec.pdf" };

describe("Media verification", () => {
  it.each([
    ["audio/mpeg", "ID3"], ["audio/mpeg", "\xff\xfb\x90\x64"],
    ["audio/ogg", "OggS"], ["audio/wav", "RIFF1234WAVE"],
    ["audio/mp4", "\0\0\0\x18ftypM4A "],
    ["image/jpeg", "\xff\xd8\xff"], ["image/png", "\x89PNG\r\n\x1a\n"],
    ["image/webp", "RIFF1234WEBP"], ["application/pdf", "%PDF-1.7"],
  ])("checks %s at the right offsets", (mime, signature) => {
    const bytes = Buffer.from(signature, "latin1");
    expect(matchesMagicBytes(mime, bytes)).toBe(true);
    expect(matchesMagicBytes(mime, Buffer.from("spoof"))).toBe(false);
    expect(matchesMagicBytes(mime === "image/webp" ? "audio/wav" : "image/webp", bytes)).toBe(false);
  });

  it("preserves text-only snapshots and removes unrecognized binary fields from media exports", () => {
    const old = JSON.parse(JSON.stringify(buildMockAuditState("Build a site.", "general")));
    expect(old.messages[0]).not.toHaveProperty("mediaMetadata");
    expect(BriefStateSchema.parse(old)).toEqual(old);

    const input = buildMockIngestResult(pdf);
    const state = buildMockAuditState(input.rawText, "general", input.mediaMetadata);
    Object.assign(state.messages[0].mediaMetadata!, { inlineData: "binary-canary" });
    Object.assign(state.messages[0], { file: "binary-canary" });
    expect(serializeBriefJson(state)).not.toContain("binary-canary");
    const result = decodeSnapshotHash(encodeSnapshotHash(state));
    expect(result.ok && result.state.messages[0].mediaMetadata?.anchors).toEqual(input.mediaAnchors);
    expect(JSON.stringify(result)).not.toContain("binary-canary");
  });

  it("shifts UTF-16 offsets after typed text and maps normalized multi-utterance quotes", () => {
    const result = buildIngestResult(audio, {
      segments: [
        { startSec: 0, endSec: 2, text: "Submit" },
        { startSec: 3, endSec: 6.5, text: "by Monday." },
      ], warnings: [],
    });
    const { rawText, mediaMetadata } = composeMessage("📎 Note", result);
    const state = buildMockAuditState(rawText, "general", mediaMetadata);
    const check = (quote: string) => verifyAuditItems(state.messages, [{
      ...state.auditItems[0], status: "confirmed", provenance: "client_quoted",
      quoteSpan: { messageIndex: 0, start: 0, end: 1, quote, verified: true, mediaAnchor: { pageNumber: 9 } },
    }]).items[0];
    expect(check("Note").quoteSpan?.mediaAnchor).toBeUndefined();
    expect(check("Submit").quoteSpan?.mediaAnchor).toEqual({ audioStartSec: 0, audioEndSec: 2 });
    const span = check("Submit by Monday").quoteSpan!;
    expect(span.mediaAnchor).toEqual({ audioStartSec: 0, audioEndSec: 6.5 });
    expect(rawText.slice(span.start, span.end)).toBe("Submit\nby Monday");
    expect(check("invented").status).toBe("unclear");
    expect(check("  ").quoteSpan).toBeNull();
    expect(AuditRequestSchema.safeParse({ rawText: "x", mediaMetadata }).success).toBe(false);
  });

  it("retains blank page numbering and rejects out-of-order, empty and invalid extractions", () => {
    const payload = { warnings: [], segments: [
      { pageNumber: 1, text: "" }, { pageNumber: 2, text: "Build a website." },
    ] };
    const result = buildIngestResult(pdf, payload);
    expect(result.warnings[0]).toContain("Page 1");
    expect(result.mediaAnchors[0]).toEqual({ pageNumber: 2, start: 0, end: result.rawText.length });
    expect(() => buildIngestResult(pdf, { ...payload, segments: [] })).toThrow(NoReadableTextError);
    expect(() => buildIngestResult(pdf, { ...payload, segments: payload.segments.reverse() })).toThrow();
    expect(() => buildIngestResult(audio, {
      warnings: [], segments: [{ startSec: 4, endSec: 1, text: "No" }],
    })).toThrow();
  });

  it("sends inline media, repairs malformed JSON once and fails closed on repeated errors", async () => {
    const generate = vi.fn<GeminiGenerateFn>().mockResolvedValueOnce("bad json")
      .mockResolvedValueOnce(JSON.stringify({
        warnings: [], segments: [{ startSec: 0, endSec: 2, text: "Build a site." }],
      }));
    const bytes = new TextEncoder().encode("OggS").buffer;
    const result = await runMultimodalIngest(audio, bytes, generate);
    expect(result.rawText).toBe("Build a site.");
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][0].inlineData).toEqual({ data: "T2dnUw==", mimeType: audio.type });
    expect(generate.mock.calls[1][0].contents).toContain("Repair");
    generate.mockClear().mockResolvedValue("{}");
    await expect(runMultimodalIngest(audio, bytes, generate)).rejects.toThrow(GeminiParseError);
    expect(generate).toHaveBeenCalledTimes(2);
  });
});
