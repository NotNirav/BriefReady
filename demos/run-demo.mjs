import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const baseUrl = (process.argv[2] || "http://127.0.0.1:3000").replace(/\/+$/, "");
const scenariosPath = resolve(process.cwd(), "demos/demo-scenarios.json");
const { scenarios } = JSON.parse(readFileSync(scenariosPath, "utf8"));

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function assertVerifiedQuotes(state, label) {
  for (const item of state.auditItems || []) {
    if (item.status === "confirmed" && item.provenance === "client_quoted") {
      assert(
        item.quoteSpan && item.quoteSpan.verified === true,
        `${label}: confirmed item "${item.id}" lacks verified quoteSpan`
      );
      const msg = state.messages[item.quoteSpan.messageIndex];
      assert(msg, `${label}: missing messageIndex ${item.quoteSpan.messageIndex}`);
      const sliced = msg.rawText.slice(item.quoteSpan.start, item.quoteSpan.end);
      assert(
        sliced === item.quoteSpan.quote,
        `${label}: offset mismatch "${sliced}" !== "${item.quoteSpan.quote}"`
      );
    }
  }
}

async function main() {
  console.log(`BriefReady Demo Runner -> ${baseUrl}\n`);

  for (const route of ["/", "/dashboard", "/llms.txt"]) {
    const res = await fetch(`${baseUrl}${route}`);
    assert(res.status === 200, `GET ${route} returned ${res.status}`);
    const nosniff = res.headers.get("x-content-type-options");
    assert(nosniff === "nosniff", `GET ${route} missing X-Content-Type-Options: nosniff`);
    console.log(`PASS GET ${route} (200, nosniff verified)`);
  }

  let firstState = null;

  for (const scenario of scenarios) {
    const auditRes = await fetch(`${baseUrl}/api/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rawText: scenario.rawText,
        domain: scenario.domain,
      }),
    });
    assert(auditRes.status === 200, `POST /api/audit (${scenario.id}) returned ${auditRes.status}`);
    assert(
      auditRes.headers.get("cache-control") === "no-store",
      `POST /api/audit (${scenario.id}) missing Cache-Control: no-store`
    );

    const state = await auditRes.json();
    assertVerifiedQuotes(state, scenario.id);

    if (scenario.id === "contradictory-hinglish-web") {
      const hasConflictItem = state.auditItems.some((item) =>
        item.id.startsWith("conflict-")
      );
      assert(
        hasConflictItem,
        "Expected deterministic contradiction items on contradictory-hinglish-web"
      );
    }

    if (!firstState) {
      firstState = { scenario, state };
    }

    console.log(
      `PASS AUDIT [${scenario.id}] mode=${state.mode} readiness=${state.readinessScore.percentage}% (${state.readinessScore.riskTier}) items=${state.auditItems.length}`
    );
  }

  if (firstState) {
    const recRes = await fetch(`${baseUrl}/api/reconcile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentState: firstState.state,
        replyText: firstState.scenario.followUpReply,
      }),
    });
    assert(recRes.status === 200, `POST /api/reconcile returned ${recRes.status}`);
    const recJson = await recRes.json();
    assertVerifiedQuotes(recJson.updatedState, "reconcile");
    assert(
      recJson.updatedState.messages.length === 2,
      "Expected 2 messages after reconcile"
    );
    assert(
      recJson.reconciliationSummary.resolvedCount >= 1,
      "Expected >= 1 resolved item after reconcile"
    );
    console.log(
      `PASS RECONCILE [${firstState.scenario.id}] "${recJson.reconciliationSummary.message}" readiness=${firstState.state.readinessScore.percentage}% -> ${recJson.updatedState.readinessScore.percentage}%`
    );
  }

  console.log("\nAll BriefReady demo checks passed.");
}

main().catch((err) => {
  console.error("DEMO CHECK FAILED:", err);
  process.exit(1);
});
