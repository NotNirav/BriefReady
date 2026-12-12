import { NextResponse } from "next/server";
import { z } from "zod";
import {
  type ApiErrorResponse,
  MAX_INTEGRATION_BODY_BYTES,
} from "@/lib/core/apiContracts";
import { BriefStateSchema } from "@/lib/core/schemas";
import { exportToLinear } from "@/lib/integrations/linear";
import { exportToNotion } from "@/lib/integrations/notion";
import {
  exportToSlack,
  validateSlackWebhookUrl,
} from "@/lib/integrations/slack";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const IntegrationExportRequestSchema = z.object({
  provider: z.enum(["notion", "linear", "slack"]),
  state: BriefStateSchema,
  dryRun: z.boolean().optional().default(false),
  config: z
    .object({
      apiKey: z.string().max(500).optional(),
      parentPageId: z.string().max(200).optional(),
      teamId: z.string().max(200).optional(),
      includeBlocked: z.boolean().optional(),
      webhookUrl: z.string().max(500).optional(),
    })
    .optional()
    .default({}),
});

function jsonError(
  err: ApiErrorResponse,
  status: number
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(err, { status, headers: SECURITY_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      configured: {
        notion: Boolean(
          process.env.NOTION_API_KEY?.trim() &&
            process.env.NOTION_PARENT_PAGE_ID?.trim()
        ),
        linear: Boolean(
          process.env.LINEAR_API_KEY?.trim() &&
            process.env.LINEAR_TEAM_ID?.trim()
        ),
        slack: Boolean(process.env.SLACK_WEBHOOK_URL?.trim()),
      },
    },
    { status: 200, headers: SECURITY_HEADERS }
  );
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

  if (
    new TextEncoder().encode(rawBodyText).length > MAX_INTEGRATION_BODY_BYTES
  ) {
    return jsonError(
      {
        error: "Export payload exceeds maximum allowed size.",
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

  const parsed = IntegrationExportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid integration request.",
        code: "INVALID_INPUT",
        details: parsed.error.flatten(),
      },
      400
    );
  }

  const { provider, state, dryRun, config } = parsed.data;
  const safeConfig = config ?? {};

  try {
    if (provider === "notion") {
      const apiKey =
        safeConfig.apiKey?.trim() || process.env.NOTION_API_KEY?.trim() || "";
      const parentPageId =
        safeConfig.parentPageId?.trim() ||
        process.env.NOTION_PARENT_PAGE_ID?.trim() ||
        "";

      if (!dryRun && (!apiKey || !parentPageId)) {
        return jsonError(
          {
            error:
              "Provide a Notion integration token and parent page ID, or run a Dry-Run preview.",
            code: "INVALID_INPUT",
          },
          400
        );
      }

      const result = await exportToNotion({
        state,
        apiKey,
        parentPageId,
        dryRun,
      });
      return NextResponse.json(
        {
          ok: true,
          mode: dryRun ? "dry_run" : "live",
          provider,
          ...result,
        },
        { status: 200, headers: SECURITY_HEADERS }
      );
    }

    if (provider === "linear") {
      const apiKey =
        safeConfig.apiKey?.trim() || process.env.LINEAR_API_KEY?.trim() || "";
      const teamId =
        safeConfig.teamId?.trim() || process.env.LINEAR_TEAM_ID?.trim() || "";

      if (!dryRun && (!apiKey || !teamId)) {
        return jsonError(
          {
            error:
              "Provide a Linear API key and team ID, or run a Dry-Run preview.",
            code: "INVALID_INPUT",
          },
          400
        );
      }

      const result = await exportToLinear({
        state,
        apiKey,
        teamId,
        includeBlocked: safeConfig.includeBlocked ?? true,
        dryRun,
      });
      return NextResponse.json(
        {
          ok: true,
          mode: dryRun ? "dry_run" : "live",
          provider,
          ...result,
        },
        { status: 200, headers: SECURITY_HEADERS }
      );
    }

    const webhookUrl =
      safeConfig.webhookUrl?.trim() ||
      process.env.SLACK_WEBHOOK_URL?.trim() ||
      "";

    if (!dryRun && !validateSlackWebhookUrl(webhookUrl)) {
      return jsonError(
        {
          error:
            "Slack webhook URL must be a valid https://hooks.slack.com/services/... URL.",
          code: "INVALID_INPUT",
        },
        400
      );
    }

    const result = await exportToSlack({
      state,
      webhookUrl,
      dryRun,
    });

    return NextResponse.json(
      {
        ok: true,
        mode: dryRun ? "dry_run" : "live",
        provider,
        ...result,
      },
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err) {
    const safeMessage =
      err instanceof Error &&
      !err.message.toLowerCase().includes("bearer") &&
      !err.message.toLowerCase().includes("hooks.slack.com")
        ? err.message
        : `Failed to export to ${provider}. Verify credentials and target ID.`;
    return jsonError(
      {
        error: safeMessage,
        code: "INTEGRATION_ERROR",
      },
      502
    );
  }
}
