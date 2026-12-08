import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import nextConfig, { SECURITY_HEADERS } from "../../next.config";
import { POST as auditPost } from "@/app/api/audit/route";
import { POST as reconcilePost } from "@/app/api/reconcile/route";
import {
  MAX_AUDIT_BODY_BYTES,
  MAX_RECONCILE_BODY_BYTES,
} from "@/lib/core/apiContracts";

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
    expect(keys).toContain("Strict-Transport-Security");
    expect(keys).toContain("Content-Security-Policy");
  });

  it("rejects oversized payloads with HTTP 413 and sets security headers on API routes", async () => {
    const auditTooBig = await auditPost(
      new Request("http://localhost/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "x".repeat(MAX_AUDIT_BODY_BYTES + 10),
      })
    );
    expect(auditTooBig.status).toBe(413);
    expect(auditTooBig.headers.get("Cache-Control")).toBe("no-store");
    expect(auditTooBig.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const reconcileTooBig = await reconcilePost(
      new Request("http://localhost/api/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "y".repeat(MAX_RECONCILE_BODY_BYTES + 10),
      })
    );
    expect(reconcileTooBig.status).toBe(413);
    expect(reconcileTooBig.headers.get("Cache-Control")).toBe("no-store");
    expect(reconcileTooBig.headers.get("X-Content-Type-Options")).toBe(
      "nosniff"
    );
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

  it("keeps root llms.txt and public/llms.txt identical and valid", () => {
    const rootLlms = readFileSync(resolve(process.cwd(), "llms.txt"), "utf8");
    const publicLlms = readFileSync(
      resolve(process.cwd(), "public/llms.txt"),
      "utf8"
    );
    expect(rootLlms).toBe(publicLlms);
    expect(rootLlms).toContain("# BriefReady");
    expect(rootLlms).toContain("POST /api/audit");
    expect(rootLlms).toContain("Round 3");
  });
});
