import type { BriefState } from "../core/schemas";
import { formatMarkdownBrief } from "../utils/exporters";

export const LINEAR_GRAPHQL_URL = "https://api.linear.app/graphql";

export interface LinearIssueInput {
  teamId: string;
  title: string;
  description: string;
  priority: number;
}

export interface LinearExportPayload {
  summaryIssue: LinearIssueInput;
  taskIssues: LinearIssueInput[];
}

export function buildLinearIssuesPayload(
  state: BriefState,
  teamId: string,
  options?: { includeBlocked?: boolean }
): LinearExportPayload {
  const includeBlocked = options?.includeBlocked ?? true;
  const cleanTeamId = teamId.trim();

  const summaryIssue: LinearIssueInput = {
    teamId: cleanTeamId,
    title: `[Scope Brief] ${state.briefSummary.projectTitle}`,
    description: formatMarkdownBrief(state),
    priority: state.readinessScore.riskTier === "high" ? 2 : 3,
  };

  const taskIssues: LinearIssueInput[] = state.checklist
    .filter((chk) => includeBlocked || !chk.blocked)
    .slice(0, 15)
    .map((chk) => ({
      teamId: cleanTeamId,
      title: chk.blocked ? `[Blocked: TBC] ${chk.title}` : chk.title,
      description: [
        `**Category:** ${chk.category}`,
        `**Provenance:** ${chk.provenance}`,
        chk.blocked
          ? `**Blocked Reason:** ${chk.blockedReason ?? "Waiting on client confirmation."}`
          : "**Status:** Ready to start",
      ].join("\n"),
      priority: chk.blocked ? 4 : 2,
    }));

  return { summaryIssue, taskIssues };
}

const ISSUE_CREATE_MUTATION = `
mutation BriefReadyIssueCreate($input: IssueCreateInput!) {
  issueCreate(input: $input) {
    success
    issue {
      id
      identifier
      url
    }
  }
}
`;

export interface LinearExportResult {
  summary: string;
  itemCount: number;
  externalUrl?: string;
  previewPayload: LinearExportPayload;
}

export async function exportToLinear(params: {
  state: BriefState;
  teamId: string;
  apiKey?: string;
  includeBlocked?: boolean;
  dryRun: boolean;
  fetchImpl?: typeof fetch;
}): Promise<LinearExportResult> {
  const previewPayload = buildLinearIssuesPayload(
    params.state,
    params.teamId || "TEAM_ID_PREVIEW",
    { includeBlocked: params.includeBlocked }
  );
  const totalIssues = 1 + previewPayload.taskIssues.length;

  if (params.dryRun) {
    return {
      summary: `Prepared ${totalIssues} Linear issue(s) (1 brief + ${previewPayload.taskIssues.length} deliverables).`,
      itemCount: totalIssues,
      previewPayload,
    };
  }

  const apiKey = params.apiKey?.trim();
  const teamId = params.teamId.trim();
  if (!apiKey || !teamId) {
    throw new Error("Linear API key and team ID are required.");
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const issuesToCreate = [
    previewPayload.summaryIssue,
    ...previewPayload.taskIssues,
  ];
  let createdCount = 0;
  let firstIssueUrl: string | undefined;

  for (const input of issuesToCreate) {
    const response = await fetchFn(LINEAR_GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: ISSUE_CREATE_MUTATION,
        variables: { input },
      }),
    });

    if (!response.ok) {
      throw new Error(`Linear API returned status ${response.status}.`);
    }

    const json = (await response.json()) as {
      errors?: Array<{ message?: string }>;
      data?: {
        issueCreate?: {
          success?: boolean;
          issue?: { url?: string };
        };
      };
    };

    if (json.errors?.length || !json.data?.issueCreate?.success) {
      throw new Error("Linear rejected issue creation.");
    }

    createdCount += 1;
    if (!firstIssueUrl && json.data.issueCreate.issue?.url) {
      firstIssueUrl = json.data.issueCreate.issue.url;
    }
  }

  return {
    summary: `Created ${createdCount} Linear issue(s) for "${params.state.briefSummary.projectTitle}".`,
    itemCount: createdCount,
    externalUrl: firstIssueUrl,
    previewPayload,
  };
}
