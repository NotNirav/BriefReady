import { NextResponse } from "next/server";
import {
  type ApiErrorResponse,
  MAX_SIGNOFF_BODY_BYTES,
} from "@/lib/core/apiContracts";
import {
  ClientSignOffSubmissionSchema,
  computeBriefDigest,
  encodeSignOffReceiptHash,
  type SignOffSessionRecord,
  SignOffSessionRecordSchema,
} from "@/lib/core/signoff";
import {
  getSignOffSession,
  isValidSignOffToken,
  updateSignOffSession,
} from "@/lib/storage/signoffStore";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const SubmitBodySchema = ClientSignOffSubmissionSchema.extend({
  fallbackSession: SignOffSessionRecordSchema.optional(),
});

function jsonError(
  err: ApiErrorResponse,
  status: number
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(err, { status, headers: SECURITY_HEADERS });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!isValidSignOffToken(token)) {
    return jsonError(
      { error: "Invalid sign-off token.", code: "INVALID_INPUT" },
      400
    );
  }

  const session = await getSignOffSession(token);
  if (!session) {
    return jsonError(
      {
        error: "Sign-off session was not found or has expired.",
        code: "NOT_FOUND",
      },
      404
    );
  }

  return NextResponse.json({ session }, { status: 200, headers: SECURITY_HEADERS });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!isValidSignOffToken(token)) {
    return jsonError(
      { error: "Invalid sign-off token.", code: "INVALID_INPUT" },
      400
    );
  }

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return jsonError(
      { error: "Unable to read request body.", code: "INVALID_JSON" },
      400
    );
  }

  if (new TextEncoder().encode(rawBodyText).length > MAX_SIGNOFF_BODY_BYTES) {
    return jsonError(
      {
        error: "Submission payload exceeds maximum allowed size.",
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
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      400
    );
  }

  const parsed = SubmitBodySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid sign-off submission payload.",
        code: "INVALID_INPUT",
        details: parsed.error.flatten(),
      },
      400
    );
  }

  let session = await getSignOffSession(token);
  if (!session && parsed.data.fallbackSession) {
    const fallback = parsed.data.fallbackSession;
    if (fallback.token === token) {
      const verifiedDigest = await computeBriefDigest(fallback.brief);
      if (verifiedDigest === fallback.briefDigest) {
        session = fallback;
      }
    }
  }

  if (!session) {
    return jsonError(
      {
        error: "Sign-off session was not found or has expired.",
        code: "NOT_FOUND",
      },
      404
    );
  }

  if (Date.parse(session.expiresAt) <= Date.now()) {
    return jsonError(
      { error: "This sign-off link has expired.", code: "EXPIRED" },
      410
    );
  }

  if (session.briefDigest !== parsed.data.briefDigest) {
    return jsonError(
      {
        error:
          "The brief digest does not match this review link. Please refresh before submitting.",
        code: "INVALID_INPUT",
      },
      409
    );
  }

  const respondedAt = new Date().toISOString();
  const recordedResponse = {
    clientName: parsed.data.clientName,
    clientEmail: parsed.data.clientEmail,
    decision: parsed.data.decision,
    clientNote: parsed.data.clientNote,
    answers: parsed.data.answers,
    briefDigest: parsed.data.briefDigest,
    respondedAt,
  };

  const updatedRecord: SignOffSessionRecord = {
    ...session,
    status: parsed.data.decision,
    response: recordedResponse,
  };

  await updateSignOffSession(token, updatedRecord);

  const receiptHash = encodeSignOffReceiptHash({
    token: updatedRecord.token,
    briefId: updatedRecord.brief.id,
    briefDigest: updatedRecord.briefDigest,
    createdAt: updatedRecord.createdAt,
    expiresAt: updatedRecord.expiresAt,
    response: recordedResponse,
  });

  return NextResponse.json(
    {
      session: updatedRecord,
      receiptHash,
    },
    { status: 200, headers: SECURITY_HEADERS }
  );
}
