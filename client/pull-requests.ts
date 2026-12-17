import { getPaseoClient, type WorkspaceRef } from "@getpaseo/plugin/client";
import { useQueries } from "@tanstack/react-query";
import { createContext, useContext } from "react";

export type CheckSummary = { state: "passed" } | { state: "failed" } | { state: "running"; quarters: number };

export type PullRequest = {
  checks?: CheckSummary;
  number: number;
  url: string;
  state: "open" | "merged" | "closed";
};

// Match Paseo 0.21.5: detailed checks win. A failure is final even if
// other jobs are pending. Skipped and cancelled jobs count as completed.
function summarizeChecks(pr: { checks?: readonly { status: string }[]; checksStatus?: string }): CheckSummary | undefined {
  if (pr.checks?.length) {
    let completed = 0;
    for (const { status } of pr.checks) {
      if (status === "failure") return { state: "failed" };
      if (status === "success" || status === "skipped" || status === "cancelled") completed++;
    }
    return completed === pr.checks.length
      ? { state: "passed" }
      : { state: "running", quarters: Math.floor(4 * completed / pr.checks.length) };
  }
  switch (pr.checksStatus) {
    case "success": return { state: "passed" };
    case "failure": return { state: "failed" };
    case "pending": return { state: "running", quarters: 0 };
  }
}

type Badges = Record<string, PullRequest>;
const key = (host: string, id: string, branch: string) => JSON.stringify([host, id, branch]);
export const PullRequests = createContext<Badges>({});

export function usePullRequest(ref: WorkspaceRef, branch?: string | null) {
  const badges = useContext(PullRequests);
  return branch ? badges[key(ref.hostId, ref.id, branch)] : undefined;
}

// The sidebar snapshot omits GitHub data. The public list includes the host's
// resolved PR, even for forks. Never infer a repository from a branch or title.
export async function readPullRequests(host: string, includeBackground: boolean): Promise<Badges> {
  const badges: Badges = {};
  const client = getPaseoClient(host);
  let cursor: string | undefined;
  do {
    const { entries, pageInfo } = await client.workspaces.list({
      includeBackground,
      page: { limit: 200, cursor },
    });
    for (const workspace of entries) {
      const runtime = workspace.githubRuntime;
      const pr = runtime?.pullRequest;
      const branch = workspace.gitRuntime?.currentBranch;
      if (!pr || runtime.error || runtime.featuresEnabled === false) continue;
      if (!branch || pr.headRefName !== branch) continue;
      // Accept only canonical GitHub PR links, without credentials or query strings.
      const match = /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/pull\/([1-9]\d*)$/.exec(pr.url);
      const number = Number(match?.[1]);
      if (!Number.isSafeInteger(number) || (pr.number != null && pr.number !== number)) continue;
      const state = pr.isMerged ? "merged" : pr.state?.toLowerCase();
      if (state !== "open" && state !== "merged" && state !== "closed") continue;
      // Like Paseo's sidebar, an open draft uses the open PR icon.
      badges[key(host, workspace.id, branch)] = { number, url: pr.url, state, checks: summarizeChecks(pr) };
    }
    cursor = pageInfo.hasMore ? pageInfo.nextCursor ?? undefined : undefined;
  } while (cursor);
  return badges;
}

function combine(results: readonly { data?: Badges; isError: boolean }[]): Badges {
  return Object.assign({}, ...results.map((result) => result.isError ? undefined : result.data));
}

export function usePullRequests(hostIds: string[], includeBackground: boolean) {
  return useQueries({
    queries: hostIds.map((host) => ({
      queryKey: ["project-groups", "pull-requests", host, includeBackground],
      queryFn: () => readPullRequests(host, includeBackground),
      staleTime: 60_000,
      refetchInterval: 60_000,
      retry: false,
    })),
    combine,
  });
}
