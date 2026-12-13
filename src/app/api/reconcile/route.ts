import { NextResponse } from "next/server";
import {
  type ApiErrorResponse,
  MAX_MESSAGE_LENGTH,
  MAX_RECONCILE_BODY_BYTES,
} from "@/lib/core/apiContracts";
import {
  GeminiParseError,
  GeminiUnavailableError,
  runGeminiReconcile,
} from "@/lib/ai/geminiClient";
import { buildMockReconcileResult } from "@/lib/ai/mockResponses";
import { ReconcileRequestSchema } from "@/lib/core/schemas";

export const maxDuration = 60;

const SECURITY_RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function jsonError(
  err: ApiErrorResponse,
  status: number
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(err, { status, headers: SECURITY_RESPONSE_HEADERS });
}

export async function POST(request: Request) {
  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return jsonError(
      {
        error: "Unable to read request body.",
        code: "INVALID_JSON",
      },
      400
    );
  }

  if (new TextEncoder().encode(rawBodyText).length > MAX_RECONCILE_BODY_BYTES) {
    return jsonError(
      {
        error: "Request payload exceeds maximum allowed size.",
        code: "INPUT_TOO_LONG",
      },
      413
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBodyText);
  } catch {
    return jsonError(
      {
        error: "Invalid JSON request body.",
        code: "INVALID_JSON",
      },
      400
    );
  }

  if (
    typeof body === "object" &&
    body !== null &&
    "replyText" in body &&
    typeof (body as { replyText?: unknown }).replyText === "string" &&
    (body as { replyText: string }).replyText.length > MAX_MESSAGE_LENGTH
  ) {
    return jsonError(
      {
        error: `Client reply exceeds maximum length of ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.`,
        code: "INPUT_TOO_LONG",
      },
      400
    );
  }

  const parsed = ReconcileRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid reconcile request.",
        code: "INVALID_INPUT",
        details: parsed.error.flatten(),
      },
      400
    );
  }

  const useMock =
    process.env.USE_MOCK_AI === "true" || !process.env.GEMINI_API_KEY?.trim();

  if (useMock) {
    const mockResult = buildMockReconcileResult(
      parsed.data.currentState,
      parsed.data.replyText,
      parsed.data.mediaMetadata
    );
    return NextResponse.json(mockResult, {
      status: 200,
      headers: SECURITY_RESPONSE_HEADERS,
    });
  }

  try {
    const liveResult = await runGeminiReconcile(
      parsed.data.currentState,
      parsed.data.replyText,
      undefined,
      parsed.data.mediaMetadata
    );
    return NextResponse.json(liveResult, {
      status: 200,
      headers: SECURITY_RESPONSE_HEADERS,
    });
  } catch (error) {
    if (error instanceof GeminiParseError) {
      return jsonError(
        {
          error:
            "AI reconciliation response could not be validated after a repair pass. Please retry.",
          code: "AI_PARSE_ERROR",
        },
        422
      );
    }
    if (error instanceof GeminiUnavailableError) {
      return jsonError(
        {
          error:
            "AI service is temporarily unavailable. Please retry or switch to mock mode.",
          code: "AI_UNAVAILABLE",
        },
        503
      );
    }
    return jsonError(
      {
        error: "Unexpected server error while reconciling client reply.",
        code: "INTERNAL_ERROR",
      },
      500
    );
  }
}
