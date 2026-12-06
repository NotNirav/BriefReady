import { NextResponse } from "next/server";
import {
  type ApiErrorResponse,
  MAX_MESSAGE_LENGTH,
} from "@/lib/apiContracts";
import {
  GeminiParseError,
  GeminiUnavailableError,
  runGeminiReconcile,
} from "@/lib/geminiClient";
import { buildMockReconcileResult } from "@/lib/mockResponses";
import { ReconcileRequestSchema } from "@/lib/schemas";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function jsonError(
  err: ApiErrorResponse,
  status: number
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(err, { status, headers: NO_STORE_HEADERS });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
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
      parsed.data.replyText
    );
    return NextResponse.json(mockResult, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  }

  try {
    const liveResult = await runGeminiReconcile(
      parsed.data.currentState,
      parsed.data.replyText
    );
    return NextResponse.json(liveResult, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    if (error instanceof GeminiParseError) {
      return jsonError(
        {
          error: error.message,
          code: "AI_PARSE_ERROR",
        },
        422
      );
    }
    if (error instanceof GeminiUnavailableError) {
      return jsonError(
        {
          error: error.message,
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
