import type { SeedDataBundle } from "@/data/sampleData";
import { applyRemoteSnapshot } from "@/lib/store";

const SYNC_INTERVAL_MS = 4000;

let syncTimer: number | null = null;
let inFlightPull: Promise<boolean> | null = null;

export function isServerSyncEnabled(): boolean {
  if (typeof window === "undefined" || typeof fetch === "undefined") return false;
  if (import.meta.env?.MODE === "test") return false;
  return true;
}

/**
 * Pull the authoritative database snapshot from the Nitro API (/api/sync),
 * backed by Neon Postgres, and update the local reactive store so all open
 * pages and components stay in sync across students, counselors, and admins.
 */
export async function pullFromServer(): Promise<boolean> {
  if (!isServerSyncEnabled()) return false;
  if (inFlightPull) return inFlightPull;

  inFlightPull = (async () => {
    try {
      const res = await fetch("/api/sync", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) return false;
      const data = (await res.json()) as Partial<SeedDataBundle>;
      await applyRemoteSnapshot(data);
      return true;
    } catch {
      return false;
    } finally {
      inFlightPull = null;
    }
  })();

  return inFlightPull;
}

/**
 * Execute an atomic server mutation against Neon Postgres (/api/actions).
 * After a successful write, immediately pulls the fresh snapshot so every
 * view in the current tab reflects the committed DB state right away.
 */
export async function pushServerAction<T = { ok: boolean; id?: string; rosterId?: string }>(
  action: string,
  actorId: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  if (!isServerSyncEnabled()) {
    return { ok: true } as T;
  }

  const res = await fetch("/api/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, actorId, payload }),
  });

  if (!res.ok) {
    let message = `Server action "${action}" failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { statusMessage?: string; message?: string };
      message = errBody.statusMessage || errBody.message || message;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  const result = (await res.json()) as T;
  await pullFromServer();
  return result;
}

/**
 * Start background synchronization with Neon Postgres across devices/tabs.
 * Syncs immediately on mount, whenever the tab regains focus/visibility,
 * whenever the browser comes back online, and every few seconds while visible.
 */
export function startDbSync(): () => void {
  if (!isServerSyncEnabled()) return () => undefined;

  void pullFromServer();

  const onFocus = () => {
    void pullFromServer();
  };
  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      void pullFromServer();
    }
  };
  const onOnline = () => {
    void pullFromServer();
  };

  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);

  if (syncTimer !== null) {
    window.clearInterval(syncTimer);
  }
  syncTimer = window.setInterval(() => {
    if (document.visibilityState === "visible" && navigator.onLine) {
      void pullFromServer();
    }
  }, SYNC_INTERVAL_MS);

  return () => {
    window.removeEventListener("focus", onFocus);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    if (syncTimer !== null) {
      window.clearInterval(syncTimer);
      syncTimer = null;
    }
  };
}
