import type { BriefState } from "../core/schemas";
import { getOpenQuestions } from "../utils/exporters";

export const NOTION_API_URL = "https://api.notion.com/v1/pages";
export const NOTION_VERSION = "2022-06-28";

type NotionRichText = Array<{ type: "text"; text: { content: string } }>;

function rt(content: string): NotionRichText {
  return [{ type: "text", text: { content: content.slice(0, 1900) } }];
}

export interface NotionPagePayload {
  parent: { page_id: string };
  properties: {
    title: {
      title: NotionRichText;
    };
  };
  children: Array<Record<string, unknown>>;
}

export function buildNotionPagePayload(
  state: BriefState,
  parentPageId: string
): NotionPagePayload {
  const s = state.briefSummary;
  const openQuestions = getOpenQuestions(state);
  const signOffText = state.signOff
    ? `Sign-Off: ${state.signOff.status.toUpperCase()}${state.signOff.clientName ? ` (${state.signOff.clientName})` : ""}`
    : "Sign-Off: Not yet requested";

  const children: Array<Record<string, unknown>> = [
    {
      object: "block",
      type: "callout",
      callout: {
        rich_text: rt(
          `Scope Readiness: ${state.readinessScore.percentage}% (${state.readinessScore.riskTier.toUpperCase()} Risk) | ${state.readinessScore.confirmedCount} Confirmed, ${state.readinessScore.unclearCount} Unclear, ${state.readinessScore.missingCount} Missing | ${signOffText}`
        ),
      },
    },
    {
      object: "block",
      type: "heading_2",
      heading_2: { rich_text: rt("Fact-Verified Brief Summary") },
    },
    ...[
      `Deliverables: ${s.deliverables}`,
      `Features: ${s.features}`,
      `Constraints: ${s.constraints}`,
      `Timeline: ${s.timeline}`,
      `Responsibilities: ${s.responsibilities}`,
      `Definition of Done: ${s.definitionOfDone}`,
    ].map((line) => ({
      object: "block",
      type: "bulleted_list_item",
      bulleted_list_item: { rich_text: rt(line) },
    })),
    {
      object: "block",
      type: "heading_2",
      heading_2: { rich_text: rt("Deliverables Checklist") },
    },
    ...state.checklist.slice(0, 30).map((chk) => ({
      object: "block",
      type: "to_do",
      to_do: {
        rich_text: rt(
          chk.blocked
            ? `[BLOCKED] ${chk.title}${chk.blockedReason ? ` — ${chk.blockedReason}` : ""}`
            : chk.title
        ),
        checked: chk.completed,
      },
    })),
    {
      object: "block",
      type: "heading_2",
      heading_2: { rich_text: rt("Open Client Questions") },
    },
    ...(openQuestions.length > 0
      ? openQuestions.slice(0, 30).map((q) => ({
          object: "block",
          type: "numbered_list_item",
          numbered_list_item: {
            rich_text: rt(
              `[${q.riskLevel.toUpperCase()}] ${q.clarifyingQuestion ?? q.title}`
            ),
          },
        }))
      : [
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: rt("All active scope items are confirmed."),
            },
          },
        ]),
  ];

  return {
    parent: { page_id: parentPageId.trim() },
    properties: {
      title: {
        title: rt(`${s.projectTitle} (BriefReady)`),
      },
    },
    children: children.slice(0, 95),
  };
}

export interface NotionExportResult {
  summary: string;
  itemCount: number;
  externalUrl?: string;
  previewPayload: NotionPagePayload;
}

export async function exportToNotion(params: {
  state: BriefState;
  parentPageId: string;
  apiKey?: string;
  dryRun: boolean;
  fetchImpl?: typeof fetch;
}): Promise<NotionExportResult> {
  const previewPayload = buildNotionPagePayload(
    params.state,
    params.parentPageId || "00000000-0000-0000-0000-000000000000"
  );

  if (params.dryRun) {
    return {
      summary: `Prepared Notion page "${params.state.briefSummary.projectTitle}" with ${previewPayload.children.length} blocks.`,
      itemCount: previewPayload.children.length,
      previewPayload,
    };
  }

  const apiKey = params.apiKey?.trim();
  const parentPageId = params.parentPageId.trim();
  if (!apiKey || !parentPageId) {
    throw new Error("Notion API key and parent page ID are required.");
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const response = await fetchFn(NOTION_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(previewPayload),
  });

  if (!response.ok) {
    throw new Error(`Notion API returned status ${response.status}.`);
  }

  const data = (await response.json()) as { url?: string };
  return {
    summary: `Created Notion page "${params.state.briefSummary.projectTitle}".`,
    itemCount: previewPayload.children.length,
    externalUrl: typeof data.url === "string" ? data.url : undefined,
    previewPayload,
  };
}
