import { NextResponse } from "next/server";
import { GeminiParseError, GeminiUnavailableError } from "@/lib/ai/geminiClient";
import { buildMockIngestResult } from "@/lib/ai/mockResponses";
import {
  ExtractionLimitError, NoReadableTextError, runMultimodalIngest,
} from "@/lib/ai/multimodalIngest";
import type { ApiErrorCode } from "@/lib/core/apiContracts";
import { fileValidationError, matchesMagicBytes, MAX_INGEST_BYTES } from "@/lib/core/mediaContracts";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const MAX_MULTIPART_BYTES = MAX_INGEST_BYTES + 16_384;

function fail(status: number, error: string, code: ApiErrorCode = "INVALID_INPUT") {
  return NextResponse.json({ error, code }, { status, headers });
}

function tooLarge() {
  return fail(413, "File exceeds the 4 MB limit.", "INPUT_TOO_LONG");
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(contentType) || !request.body) {
    return fail(400, "Expected a multipart file upload.");
  }
  if (Number(request.headers.get("content-length")) > MAX_MULTIPART_BYTES) return tooLarge();

  // Bound the stream before invoking the multipart parser, even for chunked uploads.
  let file: File;
  try {
    const reader = request.body.getReader();
    const body = new Uint8Array(MAX_MULTIPART_BYTES);
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (total + value.byteLength > MAX_MULTIPART_BYTES) return tooLarge();
        body.set(value, total);
        total += value.byteLength;
      }
    } finally {
      reader.releaseLock();
    }
    const form = await new Response(body.subarray(0, total), {
      headers: { "Content-Type": contentType },
    }).formData();
    const upload = form.get("file");
    if (!upload || typeof upload === "string" || Array.from(form.keys()).length !== 1) {
      return fail(400, "Upload exactly one file in the file field.");
    }
    file = upload;
  } catch {
    return fail(400, "Unable to read multipart upload.");
  }

  if (file.size > MAX_INGEST_BYTES) return tooLarge();
  const validationError = fileValidationError(file);
  if (validationError) return fail(400, validationError);

  try {
    const bytes = await file.arrayBuffer();
    if (!matchesMagicBytes(file.type, new Uint8Array(bytes))) {
      return fail(400, "File signature does not match its declared type.");
    }
    const useMock = process.env.USE_MOCK_AI === "true" || !process.env.GEMINI_API_KEY?.trim();
    const result = useMock ? buildMockIngestResult(file) : await runMultimodalIngest(file, bytes);
    return NextResponse.json(result, { headers });
  } catch (error) {
    if (error instanceof NoReadableTextError) return fail(422, "No readable text or speech found. Try a clearer file.");
    if (error instanceof ExtractionLimitError) return fail(422, "Extracted text is too long. Split the file into smaller parts.", "INPUT_TOO_LONG");
    if (error instanceof GeminiParseError) return fail(422, "Could not validate extracted text. Please retry.", "AI_PARSE_ERROR");
    if (error instanceof GeminiUnavailableError) return fail(503, "Media extraction is temporarily unavailable.", "AI_UNAVAILABLE");
    return fail(500, "Media extraction failed.", "INTERNAL_ERROR");
  }
}
