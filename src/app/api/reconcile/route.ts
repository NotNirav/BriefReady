import { NextResponse } from "next/server";
import type { ApiErrorResponse } from "@/lib/apiContracts";
import { buildMockReconcileResult } from "@/lib/mockResponses";
import { ReconcileRequestSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    const err: ApiErrorResponse = {
      error: "Invalid JSON request body.",
      code: "INVALID_JSON",
    };
    return NextResponse.json(err, { status: 400 });
  }

  const parsed = ReconcileRequestSchema.safeParse(body);
  if (!parsed.success) {
    const err: ApiErrorResponse = {
      error: parsed.error.issues[0]?.message ?? "Invalid reconcile request.",
      code: "INVALID_INPUT",
      details: parsed.error.flatten(),
    };
    return NextResponse.json(err, { status: 400 });
  }

  const result = buildMockReconcileResult(
    parsed.data.currentState,
    parsed.data.replyText
  );
  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
