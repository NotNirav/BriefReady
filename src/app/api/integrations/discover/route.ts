import { NextResponse } from "next/server";
import { z } from "zod";
import type { ApiErrorResponse } from "@/lib/core/apiContracts";
import { LINEAR_GRAPHQL_URL } from "@/lib/integrations/linear";
import { NOTION_VERSION } from "@/lib/integrations/notion";
import { validateSlackWebhookUrl } from "@/lib/integrations/slack";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const DiscoverRequestSchema = z.object({
  provider: z.enum(["notion", "linear", "slack"]),
  apiKey: z.string().max(500).optional(),
  webhookUrl: z.string().max(500).optional(),
});

export interface DiscoveredTargetItem {
  id: string;
  title: string;
  url?: string;
}

function jsonError(
  err: ApiErrorResponse,
  status: number
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(err, { status, headers: SECURITY_HEADERS });
}

function extractNotionPageTitle(page: Record<string, unknown>): string {
  const properties = page.properties as
    | Record<string, Record<string, unknown>>
    | undefined;
  if (properties) {
    for (const prop of Object.values(properties)) {
      if (prop?.type === "title" && Array.isArray(prop.title)) {
        const joined = prop.title
          .map((t) =>
            typeof t === "object" && t && "plain_text" in t
              ? String((t as { plain_text?: unknown }).plain_text ?? "")
              : ""
          )
          .join("")
          .trim();
        if (joined) return joined;
      }
    }
  }
  return "Untitled Notion page";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      400
    );
  }

  const parsed = DiscoverRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid integration lookup.",
        code: "INVALID_INPUT",
        details: parsed.error.flatten(),
      },
      400
    );
  }

  const { provider, apiKey, webhookUrl } = parsed.data;

  try {
    if (provider === "notion") {
      const token = apiKey?.trim() || process.env.NOTION_API_KEY?.trim() || "";
      if (!token) {
        return jsonError(
          {
            error:
              "Enter a Notion integration token first to load accessible pages.",
            code: "INVALID_INPUT",
          },
          400
        );
      }

      const res = await fetch("https://api.notion.com/v1/search", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Notion-Version": NOTION_VERSION,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filter: { value: "page", property: "object" },
          page_size: 20,
        }),
        cache: "no-store",
      });

      if (!res.ok) {
        return jsonError(
          {
            error: `Notion rejected token (${res.status}). Make sure the token is valid and pages are shared with your integration.`,
            code: "INVALID_INPUT",
          },
          res.status === 401 ? 401 : 502
        );
      }

      const data = (await res.json()) as {
        results?: Array<Record<string, unknown>>;
      };
      const items: DiscoveredTargetItem[] = (data.results ?? [])
        .map((page) => ({
          id: typeof page.id === "string" ? page.id : "",
          title: extractNotionPageTitle(page),
          url: typeof page.url === "string" ? page.url : undefined,
        }))
        .filter((item) => item.id.length > 0);

      return NextResponse.json(
        { ok: true, items },
        { status: 200, headers: SECURITY_HEADERS }
      );
    }

    if (provider === "linear") {
      const token = apiKey?.trim() || process.env.LINEAR_API_KEY?.trim() || "";
      if (!token) {
        return jsonError(
          {
            error: "Enter a Linear API key first to load your teams.",
            code: "INVALID_INPUT",
          },
          400
        );
      }

      const res = await fetch(LINEAR_GRAPHQL_URL, {
        method: "POST",
        headers: {
          Authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: "query { teams { nodes { id name key } } }",
        }),
        cache: "no-store",
      });

      if (!res.ok) {
        return jsonError(
          {
            error: `Linear rejected API key (${res.status}). Check your personal API key.`,
            code: "INVALID_INPUT",
          },
          res.status === 401 ? 401 : 502
        );
      }

      const data = (await res.json()) as {
        data?: {
          teams?: {
            nodes?: Array<{ id?: string; name?: string; key?: string }>;
          };
        };
        errors?: Array<{ message?: string }>;
      };

      if (data.errors?.length) {
        return jsonError(
          {
            error: data.errors[0]?.message ?? "Linear team lookup failed.",
            code: "INTERNAL_ERROR",
          },
          502
        );
      }

      const items: DiscoveredTargetItem[] = (data.data?.teams?.nodes ?? [])
        .filter((t) => typeof t.id === "string" && t.id.length > 0)
        .map((t) => ({
          id: t.id!,
          title: t.key ? `${t.name ?? t.id} (${t.key})` : t.name ?? t.id!,
        }));

      return NextResponse.json(
        { ok: true, items },
        { status: 200, headers: SECURITY_HEADERS }
      );
    }

    // Slack webhook format validation
    const rawWebhook =
      webhookUrl?.trim() || process.env.SLACK_WEBHOOK_URL?.trim() || "";
    if (!rawWebhook) {
      return jsonError(
        {
          error: "Enter a Slack incoming webhook URL first.",
          code: "INVALID_INPUT",
        },
        400
      );
    }
    if (!validateSlackWebhookUrl(rawWebhook)) {
      return jsonError(
        {
          error:
            "Webhook URL must be an official https://hooks.slack.com/services/... incoming webhook URL.",
          code: "INVALID_INPUT",
        },
        400
      );
    }

    return NextResponse.json(
      {
        ok: true,
        items: [
          {
            id: "webhook",
            title: "Valid Slack incoming webhook URL",
          },
        ],
      },
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch {
    return jsonError(
      {
        error: `Network error while contacting ${provider}.`,
        code: "INTERNAL_ERROR",
      },
      502
    );
  }
}
