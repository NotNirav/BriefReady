import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig, { SECURITY_HEADERS } from "../../next.config";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as ingestPost } from "@/app/api/ingest/route";
import { MAX_INGEST_BYTES } from "@/lib/core/mediaContracts";
import { POST as integrationExportPost } from "@/app/api/integrations/export/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import { POST as signOffPost } from "@/app/api/signoff/route";
import { GET as getSignOffByToken } from "@/app/api/signoff/[token]/route";
import { buildMockAuditState } from "@/lib/ai/mockResponses";
import {
  MAX_AUDIT_BODY_BYTES,
  MAX_INTEGRATION_BODY_BYTES,
  MAX_RECONCILE_BODY_BYTES,
  MAX_SIGNOFF_BODY_BYTES,
} from "@/lib/core/apiContracts";
import { validateSlackWebhookUrl } from "@/lib/integrations/slack";
import { SAMPLE_PRESETS } from "@/lib/data/samplePresets";

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Security, Static Audit & Documentation Sync", () => {
  let prevUseMock: string | undefined;

  beforeEach(() => {
    prevUseMock = process.env.USE_MOCK_AI;
    process.env.USE_MOCK_AI = "true";
  });

  afterEach(() => {
    if (prevUseMock === undefined) {
      delete process.env.USE_MOCK_AI;
    } else {
      process.env.USE_MOCK_AI = prevUseMock;
    }
    vi.restoreAllMocks();
  });

  it("configures strict HTTP security headers in next.config.ts", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const headerRules = await nextConfig.headers!();
    expect(headerRules).toHaveLength(1);
    expect(headerRules[0].source).toBe("/(.*)");

    const keys = SECURITY_HEADERS.map((h) => h.key);
    expect(keys).toContain("X-Content-Type-Options");
    expect(keys).toContain("X-Frame-Options");
    expect(keys).toContain("Referrer-Policy");
    expect(keys).toContain("Permissions-Policy");
    expect(SECURITY_HEADERS.find(h => h.key === "Permissions-Policy")?.value).toContain("microphone=(self)");
    expect(SECURITY_HEADERS.find(h => h.key === "Content-Security-Policy")?.value).toContain("media-src 'self' blob:");
    expect(keys).toContain("Strict-Transport-Security");
    expect(keys).toContain("Content-Security-Policy");
  });

  it("rejects oversized payloads with HTTP 413 and sets security headers on all API routes", async () => {
    const checks = [
      {
        handler: auditPost,
        url: "http://localhost/api/audit",
        limit: MAX_AUDIT_BODY_BYTES,
      },
      {
        handler: reconcilePost,
        url: "http://localhost/api/reconcile",
        limit: MAX_RECONCILE_BODY_BYTES,
      },
      {
        handler: signOffPost,
        url: "http://localhost/api/signoff",
        limit: MAX_SIGNOFF_BODY_BYTES,
      },
      {
        handler: integrationExportPost,
        url: "http://localhost/api/integrations/export",
        limit: MAX_INTEGRATION_BODY_BYTES,
      },
    ];

    for (const c of checks) {
      const res = await c.handler(
        new Request(c.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "x".repeat(c.limit + 10),
        })
      );
      expect(res.status).toBe(413);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }
  });

  it("enforces actual multipart limits, MIME, extension and signature before mock extraction", async () => {
    const post = (body: BodyInit) => ingestPost(new Request("http://localhost/api/ingest", { method: "POST", body }));
    function upload(name: string, type: string, data: BlobPart) {
      const form = new FormData();
      form.set("file", new Blob([data], { type }), name);
      return form;
    }
    const limit = new Uint8Array(MAX_INGEST_BYTES);
    limit.set(new TextEncoder().encode("%PDF-"));
    expect((await post(upload("spec.pdf", "application/pdf", limit))).status).toBe(200);
    for (const extra of [1, 20_000]) {
      const res = await post(upload("spec.pdf", "application/pdf", new Uint8Array(MAX_INGEST_BYTES + extra)));
      expect(res.status).toBe(413);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }
    const duplicate = upload("spec.pdf", "application/pdf", "%PDF-1.7");
    duplicate.append("file", new Blob(["test"]), "two.pdf");
    for (const body of [
      duplicate, new FormData(), "invalid",
      upload("note.ogg", "audio/ogg", ""),
      upload("spec.pdf", "text/plain", "%PDF-1.7"),
      upload("spec.jpg", "application/pdf", "%PDF-1.7"),
      upload("spec.pdf", "application/pdf", "OggS"),
    ]) expect((await post(body)).status).toBe(400);
  });

  it("blocks SSRF Slack webhook URLs and invalid sign-off tokens cleanly", async () => {
    expect(validateSlackWebhookUrl("http://169.254.169.254/latest/meta-data")).toBe(false);
    expect(validateSlackWebhookUrl("https://evil.example.com/services/T1/B1/X1")).toBe(false);
    expect(validateSlackWebhookUrl("http://hooks.slack.com/services/T1/B1/X1")).toBe(false);
    expect(validateSlackWebhookUrl("https://hooks.slack.com/services/")).toBe(false);

    const state = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );
    const ssrfRes = await integrationExportPost(
      new Request("http://localhost/api/integrations/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "slack",
          state,
          dryRun: false,
          config: { webhookUrl: "http://127.0.0.1:8080/services/steal" },
        }),
      })
    );
    expect(ssrfRes.status).toBe(400);

    const badTokenRes = await getSignOffByToken(
      new Request("http://localhost/api/signoff/bad"),
      { params: Promise.resolve({ token: "bad" }) }
    );
    expect(badTokenRes.status).toBe(400);

    const missingTokenRes = await getSignOffByToken(
      new Request("http://localhost/api/signoff/nonexistent_token_123456"),
      { params: Promise.resolve({ token: "nonexistent_token_123456" }) }
    );
    expect(missingTokenRes.status).toBe(404);
  });

  it("never logs integration tokens to console", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const secretCanary = "secret_CANARY_TOKEN_987654";
    const state = buildMockAuditState(
      SAMPLE_PRESETS[0].rawText,
      SAMPLE_PRESETS[0].domain
    );

    await integrationExportPost(
      new Request("http://localhost/api/integrations/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "notion",
          state,
          dryRun: true,
          config: { apiKey: secretCanary, parentPageId: "page-123" },
        }),
      })
    );

    const logged = [
      ...logSpy.mock.calls.flat(),
      ...warnSpy.mock.calls.flat(),
      ...errorSpy.mock.calls.flat(),
    ].map(String);
    expect(logged.some((s) => s.includes(secretCanary))).toBe(false);
  });

  it("has zero dangerouslySetInnerHTML, eval, or console.* calls in src/", () => {
    const files = collectSourceFiles(resolve(process.cwd(), "src"));
    expect(files.length).toBeGreaterThan(15);

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/dangerouslySetInnerHTML/);
      expect(content).not.toMatch(/\beval\s*\(/);
      expect(content).not.toMatch(/\bconsole\.(log|warn|error|debug|info)\b/);
    }
  });

  it("keeps public/llms.txt complete and valid", () => {
    const publicLlms = readFileSync(
      resolve(process.cwd(), "public/llms.txt"),
      "utf8"
    );
    expect(publicLlms).toContain("# BriefReady");
    expect(publicLlms).toContain("POST /api/audit");
    expect(publicLlms).toContain("POST /api/ingest");
    expect(publicLlms).toContain("POST /api/signoff");
    expect(publicLlms).toContain("POST /api/integrations/export");
    expect(publicLlms).toContain("Completed");
  });
});
