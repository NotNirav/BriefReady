import type { BriefState } from "../core/schemas";
import { getOpenQuestions } from "../utils/exporters";

export interface SlackBlockKitPayload {
  text: string;
  blocks: Array<Record<string, unknown>>;
}

/**
 * Strict SSRF guard: only official HTTPS Slack incoming webhook URLs are allowed.
 */
export function validateSlackWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "hooks.slack.com" &&
      parsed.pathname.startsWith("/services/") &&
      parsed.pathname.length > "/services/".length
    );
  } catch {
    return false;
  }
}

export function buildSlackBlockKitPayload(
  state: BriefState
): SlackBlockKitPayload {
  const s = state.briefSummary;
  const openQuestions = getOpenQuestions(state);
  const readiness = `${state.readinessScore.percentage}% (${state.readinessScore.riskTier.toUpperCase()} Risk)`;
  const signOffLine = state.signOff
    ? `${state.signOff.status.toUpperCase()}${state.signOff.clientName ? ` by ${state.signOff.clientName}` : ""}`
    : "Not requested";

  const questionLines =
    openQuestions.length > 0
      ? openQuestions
          .slice(0, 8)
          .map(
            (q, i) =>
              `${i + 1}. *[${q.riskLevel.toUpperCase()}]* ${q.clarifyingQuestion ?? q.title}`
          )
          .join("\n")
      : "_None — all active items confirmed._";

  const blocks: Array<Record<string, unknown>> = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `BriefReady: ${s.projectTitle}`.slice(0, 145),
      },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Scope Readiness:*\n${readiness}` },
        { type: "mrkdwn", text: `*Client Sign-Off:*\n${signOffLine}` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: [
          `*Deliverables:* ${s.deliverables}`,
          `*Features:* ${s.features}`,
          `*Constraints:* ${s.constraints}`,
          `*Timeline:* ${s.timeline}`,
        ]
          .join("\n")
          .slice(0, 2900),
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Open Client Questions (${openQuestions.length}):*\n${questionLines}`.slice(
          0,
          2900
        ),
      },
    },
  ];

  return {
    text: `BriefReady scope brief: ${s.projectTitle} (${readiness})`,
    blocks,
  };
}

export interface SlackExportResult {
  summary: string;
  itemCount: number;
  previewPayload: SlackBlockKitPayload;
}

export async function exportToSlack(params: {
  state: BriefState;
  webhookUrl?: string;
  dryRun: boolean;
  fetchImpl?: typeof fetch;
}): Promise<SlackExportResult> {
  const previewPayload = buildSlackBlockKitPayload(params.state);

  if (params.dryRun) {
    return {
      summary: `Prepared Slack Block Kit message with ${previewPayload.blocks.length} blocks.`,
      itemCount: previewPayload.blocks.length,
      previewPayload,
    };
  }

  const webhookUrl = params.webhookUrl?.trim() ?? "";
  if (!validateSlackWebhookUrl(webhookUrl)) {
    throw new Error(
      "Slack webhook URL must start with https://hooks.slack.com/services/."
    );
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const response = await fetchFn(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(previewPayload),
  });

  if (!response.ok) {
    throw new Error(`Slack webhook returned status ${response.status}.`);
  }

  return {
    summary: `Posted scope summary for "${params.state.briefSummary.projectTitle}" to Slack.`,
    itemCount: previewPayload.blocks.length,
    previewPayload,
  };
}
