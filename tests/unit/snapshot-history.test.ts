import { describe, expect, it } from "vitest";
import {
  applyBriefRename,
  MAX_SAVED_BRIEFS,
  removeSavedBrief,
  upsertSavedBrief,
} from "@/hooks/useBriefState";
import { buildMockAuditState } from "@/lib/ai/mockResponses";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import type { BriefState } from "@/lib/core/schemas";
import {
  decodeSnapshotHash,
  encodeSnapshotHash,
  MAX_SNAPSHOT_BYTES,
  parseImportedBriefJson,
  serializeBriefJson,
  SNAPSHOT_HASH_PREFIX,
} from "@/lib/utils/snapshot";

describe("Shareable Snapshots, JSON Import/Export & Local History", () => {
  it("round-trips a BriefState through serializeBriefJson and parseImportedBriefJson", () => {
    const state = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );

    const serialized = serializeBriefJson(state);
    const parsedWrapped = parseImportedBriefJson(serialized);
    expect(parsedWrapped.ok).toBe(true);
    if (parsedWrapped.ok) {
      expect(parsedWrapped.state.id).toBe(state.id);
      expect(parsedWrapped.state.messages[0].rawText).toBe(
        state.messages[0].rawText
      );
    }

    // Also supports direct raw BriefState JSON
    const parsedDirect = parseImportedBriefJson(JSON.stringify(state));
    expect(parsedDirect.ok).toBe(true);
  });

  it("rejects empty, oversized, malformed, and schema-invalid imported JSON", () => {
    expect(parseImportedBriefJson("").ok).toBe(false);
    expect(parseImportedBriefJson("{bad json").ok).toBe(false);
    expect(parseImportedBriefJson(JSON.stringify({ hello: "world" })).ok).toBe(
      false
    );

    const oversized = "x".repeat(MAX_SNAPSHOT_BYTES + 10);
    const oversizedRes = parseImportedBriefJson(oversized);
    expect(oversizedRes.ok).toBe(false);
  });

  it("round-trips Unicode / Hinglish BriefState through #snapshot= URL hash encoding", () => {
    const base = buildMockAuditState(
      "Bhai website chahiye — ₹50,000 budget, launch “28 June” ko.",
      "web_dev"
    );

    const hash = encodeSnapshotHash(base);
    expect(hash.startsWith(SNAPSHOT_HASH_PREFIX)).toBe(true);

    const decoded = decodeSnapshotHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.state.id).toBe(base.id);
      expect(decoded.state.messages[0].rawText).toBe(base.messages[0].rawText);
    }

    expect(decodeSnapshotHash("#other=123").ok).toBe(false);
    expect(decodeSnapshotHash(`${SNAPSHOT_HASH_PREFIX}!!!invalid!!!`).ok).toBe(
      false
    );
    expect(
      decodeSnapshotHash(
        `${SNAPSHOT_HASH_PREFIX}${Buffer.from("{bad").toString("base64url")}`
      ).ok
    ).toBe(false);
  });

  it("deduplicates, sorts newest-first, caps, and removes saved briefs cleanly", () => {
    const makeState = (id: string, updatedAt: string): BriefState => ({
      ...buildMockAuditState("Need a simple site.", "general"),
      id,
      updatedAt,
    });

    let history: BriefState[] = [];
    for (let i = 0; i < MAX_SAVED_BRIEFS + 3; i++) {
      const iso = new Date(2026, 0, i + 1).toISOString();
      history = upsertSavedBrief(history, makeState(`brief-${i}`, iso));
    }

    expect(history).toHaveLength(MAX_SAVED_BRIEFS);
    expect(history[0].id).toBe(`brief-${MAX_SAVED_BRIEFS + 2}`);

    // Upserting existing id updates in place without duplicating
    const updatedExisting = makeState(
      "brief-5",
      new Date(2027, 0, 1).toISOString()
    );
    history = upsertSavedBrief(history, updatedExisting);
    expect(history).toHaveLength(MAX_SAVED_BRIEFS);
    expect(history[0].id).toBe("brief-5");

    history = removeSavedBrief(history, "brief-5");
    expect(history.some((b) => b.id === "brief-5")).toBe(false);

    // Rename & clientName round-trip cleanly through snapshot JSON
    expect(MAX_SAVED_BRIEFS).toBe(30);
    const renamed = applyBriefRename(
      makeState("brief-rename", new Date(2027, 0, 2).toISOString()),
      "Token Dashboard Redesign",
      "Acme Robotics"
    );
    expect(renamed.briefSummary.projectTitle).toBe("Token Dashboard Redesign");
    expect(renamed.clientName).toBe("Acme Robotics");
    const roundTripped = parseImportedBriefJson(serializeBriefJson(renamed));
    expect(roundTripped.ok).toBe(true);
    if (roundTripped.ok) {
      expect(roundTripped.state.clientName).toBe("Acme Robotics");
      expect(roundTripped.state.briefSummary.projectTitle).toBe(
        "Token Dashboard Redesign"
      );
    }
  });
});
