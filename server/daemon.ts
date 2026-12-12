/// <reference types="node" />
import type { ProviderSubagent } from "../shared/rpc";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const TIMEOUT_MS = 10_000;

export interface DaemonIcon {
  mimeType: string;
  data: string;
}

/** Only the internal daemon operations that the plugin uses. */
export interface LocalDaemon {
  connect(): Promise<void>;
  close(): Promise<void>;
  getConnectionState?(): { status: string };
  getLastServerInfoMessage(): { serverId: string } | null;
  listProviderSubagents?(parentAgentId: string): Promise<{
    subagents: readonly (Omit<ProviderSubagent, "hostId" | "parentSubagentId" | "model" | "thinkingOptionId" | "subtitle"> & {
      parentSubagentId?: string | null;
      provider?: string;
      model?: string | null;
      thinkingOptionId?: string | null;
      subtitle?: string | null;
    })[];
  }>;
  listProjects(): Promise<{ projects?: unknown }>;
  getProjectIcon(projectId: string): Promise<{ icon: DaemonIcon | null; error?: string | null }>;
  removeProject(projectId: string): Promise<{ removedWorkspaceIds?: readonly string[] }>;
  renameProject(projectId: string, customName: string | null): Promise<unknown>;
  listWorkspaceLabels(): Promise<{ labels: readonly { name: string; color: string }[] }>;
  clearWorkspaceAttention(workspaceId: string): Promise<void>;
  markWorkspaceUnread(workspaceId: string): Promise<void>;
}

/** Resolve the host's internal client at runtime to match the running Paseo version. */
async function createLocalDaemon(): Promise<LocalDaemon> {
  const entry = process.argv[1];
  if (!entry) throw new Error("Paseo host modules are unavailable");
  const require = createRequire(entry);
  const load = (name: string) => import(pathToFileURL(require.resolve(name)).href);
  const [client, control, ws] = await Promise.all([
    load("@getpaseo/client/internal/daemon-client"),
    load("@getpaseo/server/daemon-control"),
    load("ws"),
  ]);
  const home = process.env.PASEO_HOME || control.resolvePaseoHome(process.env);
  const listen = (await control.readDaemonInstance(home))?.listen?.trim();
  if (!listen) throw new Error("Paseo daemon address is unavailable");
  const socketPath = listen.startsWith("unix://") || listen.startsWith("/")
    ? listen.replace(/^unix:\/\//, "")
    : undefined;
  const url = socketPath ? `ws+unix://${socketPath}:/ws` : `ws://${listen}/ws`;
  const WebSocket = ws.default ?? ws.WebSocket;
  return new client.DaemonClient({
    url,
    clientId: `cid_project_groups_${randomUUID()}`,
    clientType: "cli",
    localCredential: () => control.readLocalCredentialForTarget(home, listen) ?? undefined,
    connectTimeoutMs: TIMEOUT_MS,
    reconnect: { enabled: false },
    webSocketFactory: (target: string, config?: { headers?: Record<string, string>; protocols?: string[] }) =>
      new WebSocket(target, config?.protocols, { headers: config?.headers, ...(socketPath ? { socketPath } : {}) }),
  });
}

type DaemonCall = <T>(send: () => Promise<T>) => Promise<T>;

type Connection = {
  client: Promise<LocalDaemon>;
  ready: Promise<LocalDaemon>;
  rejectPending: Set<(error: unknown) => void>;
  closing?: Promise<void>;
  daemon?: LocalDaemon;
};

function disconnected(daemon: LocalDaemon | undefined): boolean {
  const status = daemon?.getConnectionState?.().status;
  return status === "disconnected" || status === "disposed";
}

function isTransportFailure(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  return error.code === "DAEMON_CONNECTION_LOST" || error.code === "DAEMON_REQUEST_TIMEOUT";
}

/** One socket per plugin instance. A retired generation owns its cleanup, even while connecting. */
export function createDaemonConnection(createClient: () => LocalDaemon | Promise<LocalDaemon> = createLocalDaemon) {
  let current: Connection | undefined;
  let stopped = false;
  const closing = new Set<Promise<void>>();

  function retire(connection: Connection, error: unknown) {
    if (connection.closing) return;
    if (current === connection) current = undefined;
    const closed = connection.client.then((daemon) => daemon.close()).catch(() => {});
    connection.closing = closed;
    closing.add(closed);
    void closed.then(() => closing.delete(closed));
    for (const reject of connection.rejectPending) reject(error);
    connection.rejectPending.clear();
  }

  function start(): Connection {
    const client = Promise.resolve().then(createClient);
    const ready = client.then(async (daemon) => {
      if (connection.closing) throw new Error("Paseo daemon connection closed");
      await daemon.connect();
      connection.daemon = daemon;
      return daemon;
    }).catch((error) => {
      retire(connection, error);
      throw error;
    });
    const connection: Connection = { client, ready, rejectPending: new Set() };
    return connection;
  }

  return {
    async run<T>(
      operation: (daemon: LocalDaemon, call: DaemonCall) => Promise<T>,
      { timeoutMs = TIMEOUT_MS }: { timeoutMs?: number } = {},
    ): Promise<T> {
      if (stopped) throw new Error("Paseo daemon connection closed");
      if (current && disconnected(current.daemon)) retire(current, new Error("Paseo daemon disconnected"));
      const connection = current ??= start();
      const deadline = Date.now() + timeoutMs;
      let expired = false;
      const timeoutError = new Error("Paseo daemon request timed out");
      function expire() {
        expired = true;
        retire(connection, timeoutError);
        return timeoutError;
      }
      function checkActive() {
        if (expired) throw timeoutError;
        if (connection.closing) throw new Error("Paseo daemon connection closed");
        if (Date.now() >= deadline) throw expire();
      }

      let rejectPending!: (error: unknown) => void;
      const cancelled = new Promise<never>((_, reject) => { rejectPending = reject; });
      connection.rejectPending.add(rejectPending);
      const timer = setTimeout(expire, timeoutMs);
      const result = connection.ready.then(async (daemon) => {
        checkActive();
        const value = await operation(daemon, async (send) => {
          // Check again after each await before sending the next RPC, especially writes.
          checkActive();
          return send();
        });
        checkActive();
        return value;
      }).catch((error) => {
        if (isTransportFailure(error) || disconnected(connection.daemon)) retire(connection, error);
        throw error;
      });
      void result.catch(() => {});
      try {
        return await Promise.race([result, cancelled]);
      } finally {
        clearTimeout(timer);
        connection.rejectPending.delete(rejectPending);
      }
    },

    async close() {
      stopped = true;
      if (current) retire(current, new Error("Paseo daemon connection closed"));
      await Promise.all(closing);
    },
  };
}

export type DaemonConnection = ReturnType<typeof createDaemonConnection>;
