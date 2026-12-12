import type { RpcInput, RpcOutput } from "@getpaseo/plugin";
import type { labelCatalogRpc, markWorkspaceRpc, providerSubagentsRpc, ProviderSubagent } from "../shared/rpc";
import { readCodexModels } from "./codex-models";
import type { DaemonConnection } from "./daemon";

export function createWorkspaceActions(connection: DaemonConnection, lookup = readCodexModels) {
  return {
    subagents({ parents }: RpcInput<typeof providerSubagentsRpc>): Promise<RpcOutput<typeof providerSubagentsRpc>> {
      return connection.run(async (daemon, call) => {
        const hostId = daemon.getLastServerInfoMessage()?.serverId;
        const list = daemon.listProviderSubagents?.bind(daemon);
        if (!hostId || !list) return { subagents: [] };
        const ids = [...new Set(parents.filter((ref) => ref.hostId === hostId).map((ref) => ref.id))];
        const subagents: ProviderSubagent[] = [];
        const codex: ProviderSubagent[] = [];
        // Bound concurrent daemon reads when a large sidebar first mounts.
        for (let start = 0; start < ids.length; start += 6) {
          const results = await Promise.allSettled(ids.slice(start, start + 6).map((id) => call(() => list(id))));
          for (const [offset, result] of results.entries()) {
            if (result.status === "rejected") continue; // A parent can close between listing and reading.
            for (const child of result.value.subagents) {
              if (child.status !== "running" || child.parentAgentId !== ids[start + offset]) continue;
              const item: ProviderSubagent = {
                hostId, parentAgentId: child.parentAgentId, parentSubagentId: child.parentSubagentId ?? null,
                id: child.id, title: child.title, status: child.status,
              };
              if (child.model) item.model = child.model;
              if (child.thinkingOptionId) item.thinkingOptionId = child.thinkingOptionId;
              if (child.subtitle) item.subtitle = child.subtitle;
              subagents.push(item);
              if (child.provider === "codex" && (!item.model || !item.thinkingOptionId)) codex.push(item);
            }
          }
        }
        if (codex.length) {
          const models = lookup(codex.map((worker) => worker.id));
          for (const worker of codex) {
            const info = models.get(worker.id);
            if (info?.model) worker.model ??= info.model;
            if (info?.thinkingOptionId) worker.thinkingOptionId ??= info.thinkingOptionId;
          }
        }
        return { subagents };
      });
    },

    labels({ hostId }: RpcInput<typeof labelCatalogRpc>): Promise<RpcOutput<typeof labelCatalogRpc>> {
      return connection.run(async (daemon, call) => {
        if (daemon.getLastServerInfoMessage()?.serverId !== hostId) return { labels: null };
        const { labels } = await call(() => daemon.listWorkspaceLabels());
        return { labels: labels.map(({ name, color }) => ({ name, color })) };
      });
    },

    mark({ hostId, workspaceId, read }: RpcInput<typeof markWorkspaceRpc>): Promise<RpcOutput<typeof markWorkspaceRpc>> {
      return connection.run(async (daemon, call) => {
        if (daemon.getLastServerInfoMessage()?.serverId !== hostId) return { done: false };
        await call(() => read ? daemon.clearWorkspaceAttention(workspaceId) : daemon.markWorkspaceUnread(workspaceId));
        return { done: true };
      });
    },
  };
}
