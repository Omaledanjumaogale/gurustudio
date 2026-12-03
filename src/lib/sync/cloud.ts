import { ConvexClient } from 'convex/browser';
import type { StudioStateSnapshot } from '$lib/types';

/** Public production deployment — access control lives in the sync code. */
const DEFAULT_CONVEX_URL = 'https://bold-heron-387.eu-west-1.convex.cloud';

type Status = "off" | "connecting" | "live" | "error";

interface CloudSource {
  workspace: { syncCode: string; name: string };
  snapshot(): StudioStateSnapshot;
}

interface CloudClient {
  query(reference: string, args: Record<string, unknown>): Promise<unknown>;
  mutation(reference: string, args: Record<string, unknown>): Promise<unknown>;
  onUpdate(reference: string, args: Record<string, unknown>, callback: (value: CloudRow | null) => void): () => void;
  close(): Promise<void>;
}

interface CloudRow {
  name: string;
  snapshot: string;
  savedAt: number;
}

let client: CloudClient | null = null;
let unsubscribe: (() => void) | null = null;
let activeCodeHash = "";

async function sha256(value: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Web Crypto is required for cloud sync. Use a modern browser.");
  }
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export interface CloudOptions {
  url?: string;
  code: string;
  onSnapshot: (snapshot: StudioStateSnapshot) => void;
  onStatus: (status: Status, message?: string) => void;
}

export async function connectCloud(options: CloudOptions): Promise<void> {
  await disconnectCloud();
  const codeHash = await sha256(options.code.trim().toUpperCase());
  activeCodeHash = codeHash;
  options.onStatus("connecting");
  client = new ConvexClient((options.url?.trim() || DEFAULT_CONVEX_URL).replace(/\/$/, "")) as unknown as CloudClient;
  try {
    await client.query("workspaces:getByCode", { codeHash });
    unsubscribe = client.onUpdate("workspaces:getByCode", { codeHash }, (row) => {
      if (!row) return;
      try {
        const snapshot = JSON.parse(row.snapshot) as StudioStateSnapshot;
        if (snapshot && snapshot.version === 1) options.onSnapshot(snapshot);
      } catch {
        options.onStatus("error", "The cloud snapshot could not be parsed.");
      }
    });
    options.onStatus("live");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not connect to Convex.";
    options.onStatus("error", message);
    client = null;
    throw new Error(message);
  }
}

export async function pushCloud(source: CloudSource): Promise<void> {
  if (!client || !activeCodeHash) return;
  const snapshot = source.snapshot();
  const codeHash = await sha256(source.workspace.syncCode.trim().toUpperCase());
  if (codeHash !== activeCodeHash) return;
  await client.mutation("workspaces:save", {
    codeHash,
    name: source.workspace.name,
    snapshot: JSON.stringify(snapshot),
    savedAt: snapshot.savedAt
  });
}

export async function disconnectCloud(): Promise<void> {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  if (client) {
    await client.close();
    client = null;
  }
  activeCodeHash = "";
}
