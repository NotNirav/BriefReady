import { z } from "zod";
import { type BriefState, BriefStateSchema } from "../core/schemas";

export const MAX_SNAPSHOT_BYTES = 250_000;
export const MAX_SNAPSHOT_HASH_LENGTH = 120_000;
export const SNAPSHOT_HASH_PREFIX = "#snapshot=";

export const BriefSnapshotFileSchema = z.object({
  app: z.literal("briefready"),
  schemaVersion: z.literal(1),
  exportedAt: z.string().min(1),
  state: BriefStateSchema,
});
export type BriefSnapshotFile = z.infer<typeof BriefSnapshotFileSchema>;

function utf8ToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlToBytes(b64Url: string): Uint8Array {
  if (!/^[A-Za-z0-9\-_]+$/.test(b64Url)) {
    throw new Error("Invalid base64url characters.");
  }
  const padded = b64Url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(b64Url.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Serializes a validated BriefState into a portable `.briefready.json` string.
 */
export function serializeBriefJson(state: BriefState): string {
  const validState = BriefStateSchema.parse(state);
  const payload: BriefSnapshotFile = {
    app: "briefready",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    state: validState,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Safely parses and schema-validates an imported `.briefready.json` payload
 * (supports both wrapped `BriefSnapshotFileSchema` and raw `BriefStateSchema`).
 */
export function parseImportedBriefJson(
  rawJson: string
): { ok: true; state: BriefState } | { ok: false; error: string } {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: "Imported file is empty." };
  }

  if (utf8ToBytes(rawJson).length > MAX_SNAPSHOT_BYTES) {
    return {
      ok: false,
      error: `Snapshot file exceeds maximum size of ${(MAX_SNAPSHOT_BYTES / 1000).toFixed(0)} KB.`,
    };
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: "Invalid JSON syntax in imported BriefReady snapshot.",
    };
  }

  const wrapped = BriefSnapshotFileSchema.safeParse(parsedUnknown);
  if (wrapped.success) {
    return { ok: true, state: wrapped.data.state };
  }

  const direct = BriefStateSchema.safeParse(parsedUnknown);
  if (direct.success) {
    return { ok: true, state: direct.data };
  }

  return {
    ok: false,
    error: "File does not match the BriefReady v1 snapshot schema.",
  };
}

/**
 * Encodes a BriefState into a zero-server URL fragment (`#snapshot=<base64url>`).
 */
export function encodeSnapshotHash(state: BriefState): string {
  const validState = BriefStateSchema.parse(state);
  const compactJson = JSON.stringify(validState);
  const encoded = bytesToBase64Url(utf8ToBytes(compactJson));
  const hash = `${SNAPSHOT_HASH_PREFIX}${encoded}`;
  if (hash.length > MAX_SNAPSHOT_HASH_LENGTH) {
    throw new Error(
      "Brief is too large for a URL snapshot link. Use Download .briefready.json instead."
    );
  }
  return hash;
}

/**
 * Decodes and schema-validates a `#snapshot=<base64url>` URL fragment.
 */
export function decodeSnapshotHash(
  hash: string
): { ok: true; state: BriefState } | { ok: false; error: string } {
  const trimmed = hash.trim();
  if (!trimmed.startsWith(SNAPSHOT_HASH_PREFIX)) {
    return { ok: false, error: "URL does not contain a BriefReady snapshot." };
  }
  if (trimmed.length > MAX_SNAPSHOT_HASH_LENGTH) {
    return { ok: false, error: "Shared snapshot URL exceeds safe length limit." };
  }

  const encoded = trimmed.slice(SNAPSHOT_HASH_PREFIX.length);
  if (!encoded) {
    return { ok: false, error: "Shared snapshot payload is empty." };
  }

  try {
    const jsonText = bytesToUtf8(base64UrlToBytes(encoded));
    const parsedUnknown = JSON.parse(jsonText);
    const validated = BriefStateSchema.safeParse(parsedUnknown);
    if (!validated.success) {
      return {
        ok: false,
        error: "Shared snapshot failed BriefReady schema validation.",
      };
    }
    return { ok: true, state: validated.data };
  } catch {
    return {
      ok: false,
      error: "Could not decode shared BriefReady snapshot link.",
    };
  }
}
