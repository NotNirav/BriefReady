import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GET as integrationStatusGet,
  POST as integrationExportPost,
} from "@/app/api/integrations/export/route";
import { POST as integrationDiscoverPost } from "@/app/api/integrations/discover/route";
import { POST as createSignOffPost } from "@/app/api/signoff/route";
import {
  GET as getSignOffByToken,
  POST as submitSignOffByToken,
} from "@/app/api/signoff/[token]/route";
import { buildMockAuditState } from "@/lib/ai/mockResponses";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";
import { exportToLinear, LINEAR_GRAPHQL_URL } from "@/lib/integrations/linear";
import { exportToNotion, NOTION_API_URL } from "@/lib/integrations/notion";
import { exportToSlack, validateSlackWebhookUrl } from "@/lib/integrations/slack";
import { clearMemorySignOffStoreForTests } from "@/lib/storage/signoffStore";

describe("Sign-Off API Lifecycle & Workspace Integrations (Notion, Linear, Slack)", () => {
  beforeEach(() => {
    clearMemorySignOffStoreForTests();
  });

  it("executes full POST /api/signoff -> GET /api/signoff/[token] -> POST /api/signoff/[token] flow", async () => {
    const state = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );
    const stateWithPrivateNote = {
      ...state,
      auditItems: state.auditItems.map((item, idx) =>
        idx === 0
          ? { ...item, freelancerNote: "INTERNAL_PRICING_ONLY" }
          : item
      ),
    };

    const createRes = await createSignOffPost(
      new Request("http://localhost/api/signoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: stateWithPrivateNote,
          greeting: "Please review and approve.",
          includeRiskRationale: true,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      token: string;
      briefDigest: string;
      portableReviewPath: string;
    };
    expect(created.token.length).toBeGreaterThanOrEqual(16);
    expect(created.portableReviewPath).toContain("#payload=");

    const getRes = await getSignOffByToken(
      new Request(`http://localhost/api/signoff/${created.token}`),
      { params: Promise.resolve({ token: created.token }) }
    );
    expect(getRes.status).toBe(200);
    const fetched = (await getRes.json()) as { session: { brief: unknown } };
    expect(JSON.stringify(fetched.session.brief)).not.toContain(
      "INTERNAL_PRICING_ONLY"
    );

    const openGap = state.auditItems.find((i) => i.status !== "confirmed")!;
    const submitRes = await submitSignOffByToken(
      new Request(`http://localhost/api/signoff/${created.token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: "Neha Kapoor",
          clientEmail: "neha@bakery.co",
          decision: "approved",
          clientNote: "Approved!",
          answers: [
            { auditItemId: openGap.id, answer: "June 20 hard launch date" },
          ],
          briefDigest: created.briefDigest,
        }),
      }),
      { params: Promise.resolve({ token: created.token }) }
    );
    expect(submitRes.status).toBe(200);
    const submitted = (await submitRes.json()) as {
      session: { status: string };
      receiptHash: string;
    };
    expect(submitted.session.status).toBe("approved");
    expect(submitted.receiptHash.startsWith("#signoff-receipt=")).toBe(true);
  });

  it("supports Dry-Run previews for Notion, Linear, and Slack via POST /api/integrations/export", async () => {
    const statusRes = await integrationStatusGet();
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as {
      configured: { notion: boolean; linear: boolean; slack: boolean };
    };
    expect(typeof statusJson.configured.notion).toBe("boolean");

    const state = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );

    for (const provider of ["notion", "linear", "slack"] as const) {
      const res = await integrationExportPost(
        new Request("http://localhost/api/integrations/export", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            state,
            dryRun: true,
          }),
        })
      );
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        mode: string;
        provider: string;
        itemCount: number;
        previewPayload: unknown;
      };
      expect(data.ok).toBe(true);
      expect(data.mode).toBe("dry_run");
      expect(data.provider).toBe(provider);
      expect(data.itemCount).toBeGreaterThan(0);
      expect(data.previewPayload).toBeTruthy();
    }
  });

  it("calls pinned Notion, Linear, and Slack API endpoints in live mode with mocked fetch", async () => {
    const state = buildMockAuditState(
      SAMPLE_PRESETS[1].rawText,
      SAMPLE_PRESETS[1].domain
    );

    const notionFetch = vi.fn(async () =>
      new Response(JSON.stringify({ url: "https://www.notion.so/test-page" }), {
        status: 200,
      })
    ) as unknown as typeof fetch;

    const notionRes = await exportToNotion({
      state,
      parentPageId: "page-123",
      apiKey: "secret_test",
      dryRun: false,
      fetchImpl: notionFetch,
    });
    expect(notionRes.externalUrl).toBe("https://www.notion.so/test-page");
    expect(notionFetch).toHaveBeenCalledWith(
      NOTION_API_URL,
      expect.objectContaining({ method: "POST" })
    );

    const linearFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            issueCreate: {
              success: true,
              issue: { url: "https://linear.app/team/issue/BR-1" },
            },
          },
        }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;

    const linearRes = await exportToLinear({
      state,
      teamId: "team-123",
      apiKey: "lin_api_test",
      dryRun: false,
      fetchImpl: linearFetch,
    });
    expect(linearRes.externalUrl).toBe("https://linear.app/team/issue/BR-1");
    expect(linearFetch).toHaveBeenCalledWith(
      LINEAR_GRAPHQL_URL,
      expect.objectContaining({ method: "POST" })
    );

    const validHook = "https://hooks.slack.com/services/T000/B000/XXXX";
    expect(validateSlackWebhookUrl(validHook)).toBe(true);
    const slackFetch = vi.fn(async () => new Response("ok", { status: 200 })) as unknown as typeof fetch;
    const slackRes = await exportToSlack({
      state,
      webhookUrl: validHook,
      dryRun: false,
      fetchImpl: slackFetch,
    });
    expect(slackRes.itemCount).toBeGreaterThan(0);
    expect(slackFetch).toHaveBeenCalledWith(
      validHook,
      expect.objectContaining({ method: "POST" })
    );
  });

  it("validates Slack webhook URLs and rejects missing credentials on POST /api/integrations/discover", async () => {
    const invalidSlack = await integrationDiscoverPost(
      new Request("http://localhost/api/integrations/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "slack",
          webhookUrl: "https://evil.example.com/hook",
        }),
      })
    );
    expect(invalidSlack.status).toBe(400);

    const validSlack = await integrationDiscoverPost(
      new Request("http://localhost/api/integrations/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "slack",
          webhookUrl: "https://hooks.slack.com/services/T000/B000/XXXX",
        }),
      })
    );
    expect(validSlack.status).toBe(200);
    const validSlackData = (await validSlack.json()) as {
      ok: boolean;
      items: Array<{ id: string }>;
    };
    expect(validSlackData.ok).toBe(true);
    expect(validSlackData.items).toHaveLength(1);

    const missingNotion = await integrationDiscoverPost(
      new Request("http://localhost/api/integrations/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "notion", apiKey: "" }),
      })
    );
    expect(missingNotion.status).toBe(400);
  });
});
