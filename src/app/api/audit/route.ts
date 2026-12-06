import { NextResponse } from "next/server";
import type { ApiErrorResponse } from "@/lib/apiContracts";
import { buildMockAuditState } from "@/lib/mockResponses";
import { AuditRequestSchema } from "@/lib/schemas";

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

  const parsed = AuditRequestSchema.safeParse(body);
  if (!parsed.success) {
    const err: ApiErrorResponse = {
      error: parsed.error.issues[0]?.message ?? "Invalid audit request.",
      code: "INVALID_INPUT",
      details: parsed.error.flatten(),
    };
    return NextResponse.json(err, { status: 400 });
  }

  const state = buildMockAuditState(parsed.data.rawText, parsed.data.domain);
  return NextResponse.json(state, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
