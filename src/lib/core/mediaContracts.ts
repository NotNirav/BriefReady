import { z } from "zod";
import { MAX_MESSAGE_LENGTH } from "./apiContracts";

export const MAX_INGEST_BYTES = 4_000_000;

const extensions = {
  "audio/mpeg": ["mp3"],
  "audio/ogg": ["ogg", "oga", "opus"],
  "audio/wav": ["wav"],
  "audio/mp4": ["m4a", "mp4"],
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
} as const;

type MediaMime = keyof typeof extensions;
export const MEDIA_MIME_TYPES = Object.keys(extensions) as MediaMime[];
export const MEDIA_ACCEPT = MEDIA_MIME_TYPES.filter(type => !type.startsWith("audio/"))
  .flatMap(type => [type, ...extensions[type].map(ext => "." + ext)]).join(",");

export function isMediaMime(value: string): value is MediaMime {
  return MEDIA_MIME_TYPES.some(type => type === value);
}

export function mediaKindFor(type: MediaMime) {
  if (type === "application/pdf") return "pdf";
  return type.startsWith("audio/") ? "audio" : "image";
}

export function fileValidationError(file: Pick<File, "name" | "size" | "type">) {
  if (file.size > MAX_INGEST_BYTES) return "File exceeds the 4 MB limit.";
  if (!file.size) return "This file is empty.";
  if (!isMediaMime(file.type)) return "Choose MP3, OGG, WAV, M4A, PNG, JPEG, WebP or PDF.";
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (!file.name.trim() || file.name.length > 255 || /[\\/\r\n]/.test(file.name) ||
      (file.name.includes(".") && !extensions[file.type].some(x => x === ext))) {
    return "Check the file name and extension match the file type.";
  }
  return null;
}

export function matchesMagicBytes(type: string, bytes: Uint8Array): boolean {
  const at = (offset: number, signature: string) =>
    bytes.length >= offset + signature.length &&
    Array.from(signature).every((ch, i) => bytes[offset + i] === ch.charCodeAt(0));

  switch (type) {
    case "application/pdf": return at(0, "%PDF-");
    case "image/png": return at(0, "\x89PNG\r\n\x1a\n");
    case "image/jpeg": return at(0, "\xff\xd8\xff");
    case "image/webp": return at(0, "RIFF") && at(8, "WEBP");
    case "audio/ogg": return at(0, "OggS");
    case "audio/wav": return at(0, "RIFF") && at(8, "WAVE");
    case "audio/mp4":
      return at(4, "ftyp") && ["M4A ", "M4B ", "isom", "iso2", "mp41", "mp42"].some(brand => at(8, brand));
    case "audio/mpeg":
      // ID3 tag or MPEG Layer III frame sync, excluding reserved version.
      return at(0, "ID3") || (bytes.length >= 4 && bytes[0] === 0xff &&
        (bytes[1] & 0xe6) === 0xe2 && (bytes[1] & 0x18) !== 0x08);
    default: return false;
  }
}

const seconds = z.number().finite().nonnegative();
const page = z.number().int().positive().safe();
const location = z.object({
  audioStartSec: seconds.optional(),
  audioEndSec: seconds.optional(),
  pageNumber: page.optional(),
  excerpt: z.string().min(1).max(160).optional(),
});

export const QuoteMediaAnchorSchema = location.refine(a => {
  if (a.audioStartSec !== undefined || a.audioEndSec !== undefined) {
    return a.audioStartSec !== undefined && a.audioEndSec !== undefined &&
      a.audioEndSec > a.audioStartSec && !a.pageNumber && !a.excerpt;
  }
  return Boolean(a.pageNumber) !== Boolean(a.excerpt);
});

export const MediaAnchorSchema = location.extend({
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
}).refine(a => a.end > a.start && a.end <= MAX_MESSAGE_LENGTH);
export type MediaAnchor = z.infer<typeof MediaAnchorSchema>;

export const MediaNotesSchema = z.array(z.string().trim().min(1).max(300)).max(20);
export const MediaMetadataSchema = z.object({
  kind: z.enum(["text", "audio", "image", "pdf"]),
  fileName: z.string().min(1).max(255),
  mimeType: z.string(),
  durationSec: seconds.optional(),
  pageCount: page.optional(),
  anchors: z.array(MediaAnchorSchema).max(500),
  warnings: MediaNotesSchema.optional(),
  visualObservations: MediaNotesSchema.optional(),
}).refine(m => {
  if (m.kind === "text") return m.mimeType === "text/plain" && !m.anchors.length;
  if (!isMediaMime(m.mimeType) || mediaKindFor(m.mimeType) !== m.kind || !m.anchors.length) return false;
  if (m.kind !== "image" && m.visualObservations?.length) return false;
  return m.anchors.every((a, i) => {
    const prev = m.anchors[i - 1];
    if (prev && a.start < prev.end) return false;
    if (m.kind === "audio") {
      return a.audioStartSec !== undefined && a.audioEndSec !== undefined &&
        a.audioEndSec > a.audioStartSec && !a.pageNumber && !a.excerpt &&
        a.audioStartSec >= (prev?.audioStartSec ?? 0) &&
        (m.durationSec === undefined || a.audioEndSec <= m.durationSec);
    }
    if (a.audioStartSec !== undefined || a.audioEndSec !== undefined) return false;
    if (m.kind === "image") return !a.pageNumber;
    return !a.excerpt && a.pageNumber !== undefined &&
      a.pageNumber >= (prev?.pageNumber ?? 1) &&
      (m.pageCount === undefined || a.pageNumber <= m.pageCount);
  });
}, "Invalid media type or source locations.");
export type MediaMetadata = z.infer<typeof MediaMetadataSchema>;

export function anchorsFit(rawText: string, media?: MediaMetadata) {
  return !media || media.anchors.every(a => a.end <= rawText.length &&
    (!a.excerpt || rawText.slice(a.start, a.end).startsWith(a.excerpt)));
}

export const IngestResultSchema = z.object({
  rawText: z.string().max(MAX_MESSAGE_LENGTH).refine(text => Boolean(text.trim())),
  mediaKind: z.enum(["audio", "image", "pdf"]),
  mediaAnchors: z.array(MediaAnchorSchema).min(1).max(500),
  mediaMetadata: MediaMetadataSchema,
  warnings: MediaNotesSchema,
}).refine(r => r.mediaKind === r.mediaMetadata.kind && anchorsFit(r.rawText, r.mediaMetadata) &&
  JSON.stringify(r.mediaAnchors) === JSON.stringify(r.mediaMetadata.anchors));
export type IngestResult = z.infer<typeof IngestResultSchema>;

export function mediaLabel(media?: MediaMetadata) {
  switch (media?.kind) {
    case "audio": return "Voice note";
    case "pdf": return "PDF";
    case "image": return "Screenshot OCR";
    default: return "Text";
  }
}
