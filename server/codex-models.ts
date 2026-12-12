/// <reference types="node" />
import { homedir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

interface ModelInfo {
  model?: string;
  thinkingOptionId?: string;
}

function field(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/**
 * Codex supplies thread IDs to Paseo but does not currently include the model
 * in its worker list. Look up just those running IDs, never a workspace default.
 * A new Codex schema or a host without built-in SQLite must not hide the rows.
 */
export function readCodexModels(
  ids: readonly string[],
  file = join(process.env.CODEX_HOME || join(homedir(), ".codex"), "state_5.sqlite"),
): Map<string, ModelInfo> {
  const result = new Map<string, ModelInfo>();
  if (!ids.length) return result;
  let db: DatabaseSync | undefined;
  try {
    const sqlite = process.getBuiltinModule?.("node:sqlite");
    if (!sqlite?.DatabaseSync) return result;
    db = new sqlite.DatabaseSync(file, { readOnly: true });
    const query = db.prepare("SELECT model, reasoning_effort FROM threads WHERE id = ?");
    for (const id of new Set(ids)) {
      const row = query.get(id);
      if (!row) continue;
      const model = field(row.model);
      const thinkingOptionId = field(row.reasoning_effort);
      if (model || thinkingOptionId) result.set(id, { model, thinkingOptionId });
    }
  } catch {
    // The state file is optional and may be locked while Codex updates it.
  } finally {
    db?.close();
  }
  return result;
}
