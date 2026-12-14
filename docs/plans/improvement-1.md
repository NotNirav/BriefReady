# Improvement 1: Multimodal Voice Note, Screenshot & PDF Ingestion

## 1. Feature Summary

Freelancers rarely receive clean, text-only project specs. Clients send WhatsApp voice notes (`.ogg`, `.mp3`, `.wav`, `.m4a`), screenshots of competitor apps or messy email threads (`.png`, `.jpg`, `.webp`), and multi-page RFP or brand-guideline `.pdf` files.

**Improvement 1** lets users drop audio notes, screenshots, and PDFs directly into BriefReady's intake composer and follow-up reply bar. Using Gemini multimodal understanding paired with BriefReady's deterministic verification layer, every extracted requirement stays bound to its verbatim source text plus a media anchor (`audioStartSec..audioEndSec` for voice notes, `pageNumber` for PDFs, or `excerpt` for screenshots), preserving our zero-fabrication (`"To be confirmed"`) guarantee.

---

## 2. Current Codebase Structure & Touchpoints

BriefReady currently processes text-only inputs across the following layered structure:

```text
src/
├── app/
│   ├── api/
│   │   ├── audit/route.ts                # Accepts JSON { rawText, domain } (100 KB cap)
│   │   └── reconcile/route.ts            # Accepts JSON { currentState, replyText } (400 KB cap)
│   ├── dashboard/page.tsx                # Intake composer + split-pane Bento Studio
│   └── page.tsx                          # LandingPage entry & pendingAudit handoff
├── components/
│   ├── landing/LandingPage.tsx           # Direct message composer on /
│   └── studio/
│       ├── SourcePanel.tsx               # Renders locked ClientMessage[] + [start, end] <mark> highlights
│       └── ReplyReconcileBar.tsx         # Follow-up reply text composer
├── hooks/useBriefState.ts                # Session state, runAudit(), reconcileReply(), localStorage history
├── lib/
│   ├── core/
│   │   ├── schemas.ts                    # ClientMessageSchema, QuoteSpanSchema, BriefStateSchema
│   │   ├── apiContracts.ts               # MAX_MESSAGE_LENGTH, MAX_AUDIT_BODY_BYTES, Error codes
│   │   └── verifier.ts                   # findVerifiedSpan() + verifyAuditItems() auto-demotion
│   └── ai/
│       ├── geminiClient.ts               # runGeminiAudit(), runGeminiReconcile()
│       └── mockResponses.ts              # Deterministic offline fallback
└── tests/
    ├── unit/verifier.test.ts
    ├── integration/backend-demo.test.ts
    └── security/security.test.ts
```

### Existing Touchpoints We Will Extend
- `src/lib/core/schemas.ts`: Currently `ClientMessageSchema` holds `{ id, index, label, rawText, timestamp }` and `QuoteSpanSchema` holds `{ messageIndex, quote, start, end, verified }`.
- `src/lib/core/verifier.ts`: Verifies character offsets strictly inside `messages[messageIndex].rawText`.
- `src/components/studio/SourcePanel.tsx`: Splits `rawText` at `[start, end]` to highlight quoted requirements.
- `src/app/dashboard/page.tsx` & `src/components/studio/ReplyReconcileBar.tsx`: Currently accept pasted text only.

---

## 3. What We Are Adding & Architecture Integration

### Flow Overview

```mermaid
flowchart LR
    U["User drops Audio / Image / PDF"] --> DZ["AttachmentDropzone.tsx (Client MIME + 4 MB Check)"]
    DZ --> API["POST /api/ingest (multipart/form-data, Zero Disk Write)"]
    API -->|"USE_MOCK_AI=true"| MOCK["mockResponses.ts (Deterministic Transcript/OCR)"]
    API -->|"Live mode"| MM["multimodalIngest.ts (Gemini Multimodal Transcript/OCR + Anchors)"]
    MOCK --> NORM["Verified Transcript/Text + mediaMetadata + mediaAnchors"]
    MM --> NORM
    NORM --> AUD["Existing POST /api/audit or /api/reconcile Pipeline"]
    AUD --> VER["verifier.ts + vagueLexicon.ts + contradictions.ts + readiness.ts"]
    VER --> UI["SourcePanel.tsx + MediaSourceViewer.tsx (Timestamp & Page Jump)"]
```

### New Modules to Add
1. **`src/lib/core/mediaContracts.ts`**
   - Defines allowlisted MIME types (`audio/mpeg`, `audio/ogg`, `audio/wav`, `audio/mp4`, `image/png`, `image/jpeg`, `image/webp`, `application/pdf`), max file size (`4_000_000` bytes to stay safely within Vercel serverless payload limits), and magic-byte header validation helpers.
2. **`src/lib/ai/multimodalIngest.ts`**
   - Processes uploaded in-memory `ArrayBuffer` payloads (never written to disk) via `@google/genai` multimodal `inlineData` parts.
   - Prompts Gemini for:
     - **Audio:** Verbatim transcript segmented into timestamped utterances (`startSec`, `endSec`, `text`).
     - **PDF:** Page-indexed text extraction (`pageNumber`, `text`) flagging unreadable/scanned areas rather than guessing.
     - **Images / Screenshots:** Verbatim OCR text + concise visual UI observation list clearly labeled as visual evidence.
   - Returns structured `IngestResult` (`rawText`, `mediaKind`, `mediaAnchors[]`, `warnings[]`) validated by Zod.
3. **`src/app/api/ingest/route.ts`**
   - Stateless `POST /api/ingest` endpoint handling `multipart/form-data`.
   - Enforces `MAX_INGEST_BYTES`, checks magic bytes (rejecting spoofed extensions with HTTP `400` / `415`), falls back cleanly to deterministic mock ingestion when `USE_MOCK_AI=true`, and returns `Cache-Control: no-store` + `X-Content-Type-Options: nosniff`.
4. **`src/components/studio/AttachmentDropzone.tsx`**
   - Accessible drag-and-drop / file-picker pill supporting audio, image, and PDF uploads with client-side size/type validation, upload progress, and preview chips before running the audit or reconciliation.
5. **`src/components/studio/MediaSourceViewer.tsx`**
   - Renders media provenance pills inside `SourcePanel.tsx` (e.g., `Voice Note 00:42–00:58`, `PDF Page 3`, `Screenshot OCR`) and connects with click-to-highlight so clicking an audit item jumps directly to both the verified transcript span and its timestamp/page badge.

### Existing Files to Update
- **`src/lib/core/schemas.ts`**:
  - Add optional `MediaMetadataSchema` (`kind: "text" | "audio" | "image" | "pdf"`, `fileName`, `mimeType`, `durationSec?`, `pageCount?`, `anchors: MediaAnchorSchema[]`) to `ClientMessageSchema`.
  - Add optional `mediaAnchor` (`{ audioStartSec?, audioEndSec?, pageNumber? }`) to `QuoteSpanSchema` so all existing text-only `BriefState` records remain 100% backward-compatible.
- **`src/lib/core/verifier.ts`**:
  - Preserve exact `[start, end]` verification against `ClientMessage.rawText` (the extracted verbatim transcript/OCR text), and attach the matching `mediaAnchor` from `ClientMessage.mediaMetadata.anchors` whenever the verified `[start, end]` overlaps a timestamped/paged anchor.
- **`src/lib/ai/geminiClient.ts` & `src/lib/ai/mockResponses.ts`**:
  - Pass media source labels and deterministic mock transcripts/OCR outputs so `AuditList` and `ReplyReconcileBar` work end-to-end offline and in Vitest.
- **`src/app/dashboard/page.tsx`, `src/components/landing/LandingPage.tsx`, `src/components/studio/ReplyReconcileBar.tsx`, `src/components/studio/SourcePanel.tsx`**:
  - Embed `AttachmentDropzone` in intake and reply bars, and render `MediaSourceViewer` badges in `SourcePanel`.

---

## 4. Rough Implementation Map

1. **Phase 1 — Schemas & Media Contracts (`src/lib/core/`)**
   - Extend `schemas.ts` with backward-compatible optional media fields.
   - Implement `mediaContracts.ts` (MIME allowlist, size limit, magic-byte validation).
   - Extend `verifier.ts` to map verified text spans to overlapping audio timestamps or PDF page numbers.
2. **Phase 2 — Stateless Ingestion API & Gemini Multimodal (`src/lib/ai/`, `src/app/api/ingest/`)**
   - Build `multimodalIngest.ts` using `@google/genai` multimodal parts with strict Zod output schema and 1-retry parse repair.
   - Add deterministic mock ingestion responses in `mockResponses.ts`.
   - Build `POST /api/ingest` route with strict payload validation, zero disk writes, and zero logging of media contents.
3. **Phase 3 — Studio Dropzone & Source Anchoring UI (`src/components/`)**
   - Build `AttachmentDropzone.tsx` and wire it into `LandingPage.tsx`, `dashboard/page.tsx` intake, and `ReplyReconcileBar.tsx`.
   - Build `MediaSourceViewer.tsx` and render timestamp/page pills inside `SourcePanel.tsx` and `AuditList.tsx`.
   - Ensure `#snapshot=` URL hash size guards gracefully exclude raw binary media (storing only the verified transcript/anchors).
4. **Phase 4 — Automated Tests & Security Verification (`tests/`)**
   - Add `tests/unit/multimodal.test.ts`: magic-byte rejection, anchor-to-span alignment, backward compatibility of `BriefStateSchema`.
   - Add `tests/integration/ingest-route.test.ts`: mock-mode `POST /api/ingest` + `POST /api/audit` flow for audio, image, and PDF inputs.
   - Extend `tests/security/security.test.ts` to verify oversized uploads return HTTP `413` and invalid MIME/magic bytes return HTTP `400`.

---

## 5. Privacy & Security Guardrails

- **In-Memory Processing Only:** Uploaded buffers live strictly in request memory for the duration of `POST /api/ingest` and are never written to disk or object storage.
- **Magic-Byte Verification:** Validate actual file signatures (`%PDF-`, PNG/JPEG/WEBP headers, MP3/OGG/WAV/M4A signatures) instead of trusting `file.type` or filename extensions.
- **No Unverified Claims:** Even with multimodal extraction, `verifyAuditItems` still guarantees that no `confirmed` requirement exists without a verified span inside the extracted verbatim transcript/OCR text.
