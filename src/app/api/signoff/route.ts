import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  type ApiErrorResponse,
  MAX_SIGNOFF_BODY_BYTES,
} from "@/lib/core/apiContracts";
import { BriefStateSchema } from "@/lib/core/schemas";
import {
  computeBriefDigest,
  encodeSignOffPayloadHash,
  sanitizeBriefForClient,
  type SignOffSessionRecord,
} from "@/lib/core/signoff";
import {
  createSignOffSession,
  DEFAULT_SIGNOFF_TTL_SECONDS,
  isPersistentStoreConfigured,
} from "@/lib/storage/signoffStore";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const CreateSignOffRequestSchema = z.object({
  state: BriefStateSchema,
  greeting: z.string().trim().max(600).optional().default(""),
  includeRiskRationale: z.boolean().optional().default(true),
});

function jsonError(
  err: ApiErrorResponse,
  status: number
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(err, { status, headers: SECURITY_HEADERS });
}

export async function POST(request: Request) {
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
        error: "Sign-off payload exceeds maximum allowed size.",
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

  const parsed = CreateSignOffRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid sign-off request.",
        code: "INVALID_INPUT",
        details: parsed.error.flatten(),
      },
      400
    );
  }

  try {
    const sanitizedBrief = sanitizeBriefForClient(parsed.data.state, {
      includeRiskRationale: parsed.data.includeRiskRationale,
    });
    const briefDigest = await computeBriefDigest(sanitizedBrief);
    const token = randomBytes(24).toString("base64url");
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(
      Date.now() + DEFAULT_SIGNOFF_TTL_SECONDS * 1000
    ).toISOString();

    const record: SignOffSessionRecord = {
      token,
      briefDigest,
      createdAt,
      expiresAt,
      status: "pending",
      greeting: parsed.data.greeting,
      brief: sanitizedBrief,
      response: null,
    };

    await createSignOffSession(record, DEFAULT_SIGNOFF_TTL_SECONDS);

    const reviewPath = `/review/${token}`;
    let portableReviewPath = reviewPath;
    try {
      const payloadHash = encodeSignOffPayloadHash(record);
      portableReviewPath = `${reviewPath}${payloadHash}`;
    } catch {
      // Fallback to direct path if brief exceeds portable URL hash cap
    }

    return NextResponse.json(
      {
        token,
        reviewPath,
        portableReviewPath,
        briefDigest,
        createdAt,
        expiresAt,
        storageMode: isPersistentStoreConfigured() ? "kv" : "ephemeral",
      },
      { status: 201, headers: SECURITY_HEADERS }
    );
  } catch {
    return jsonError(
      {
        error: "Failed to create client sign-off link.",
        code: "INTERNAL_ERROR",
      },
      500
    );
  }
}
