import { buildSeedData, type SeedDataBundle } from "@/data/sampleData";
import { clearAllPdfFiles } from "@/lib/files";

export type CollectionName = keyof SeedDataBundle;

const PREFIX = "campus_care_v2_";
const SCHEMA_VERSION_KEY = `${PREFIX}schema_version`;
const TX_VERSION_KEY = `${PREFIX}tx_version`;
const CURRENT_SCHEMA_VERSION = 3;
const MAX_JSON_BYTES = 4 * 1024 * 1024; // 4 MB

export class StoreConflictError extends Error {
  constructor(message = "Data was updated in another tab. Please try again.") {
    super(message);
    this.name = "Conflict";
  }
}

export class StoreQuotaError extends Error {
  constructor(message = "Browser storage limit (4 MB) exceeded.") {
    super(message);
    this.name = "Validation";
  }
}

const memoryFallback = new Map<string, string>();
let seedingPromise: Promise<void> | null = null;
let reseededNotice = false;

function getStorageItem(key: string): string | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return memoryFallback.get(key) ?? null;
}

function setStorageItem(key: string, value: string): void {
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(key, value);
  } else {
    memoryFallback.set(key, value);
  }
}

function removeStorageItem(key: string): void {
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.removeItem(key);
  } else {
    memoryFallback.delete(key);
  }
}

function getTxVersion(): number {
  const raw = getStorageItem(TX_VERSION_KEY);
  return raw ? parseInt(raw, 10) || 0 : 0;
}

let channel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel("campus_care");
  }
  return channel;
}

export function subscribeToStore(listener: (collections: CollectionName[]) => void): () => void {
  const bc = getChannel();
  const onBroadcast = (event: MessageEvent) => {
    if (event.data?.type === "store_updated" && Array.isArray(event.data.collections)) {
      listener(event.data.collections);
    }
  };
  const onLocal = (event: Event) => {
    const custom = event as CustomEvent<{ collections: CollectionName[] }>;
    if (custom.detail?.collections) {
      listener(custom.detail.collections);
    }
  };

  bc?.addEventListener("message", onBroadcast);
  if (typeof window !== "undefined") {
    window.addEventListener("campus_care_store_updated", onLocal);
  }

  return () => {
    bc?.removeEventListener("message", onBroadcast);
    if (typeof window !== "undefined") {
      window.removeEventListener("campus_care_store_updated", onLocal);
    }
  };
}

function broadcastUpdate(collections: CollectionName[]): void {
  getChannel()?.postMessage({ type: "store_updated", collections });
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("campus_care_store_updated", { detail: { collections } })
    );
  }
}

export function consumeReseededNotice(): boolean {
  const val = reseededNotice;
  reseededNotice = false;
  return val;
}

async function runMigrationsIfNeeded(): Promise<void> {
  const rawVersion = getStorageItem(SCHEMA_VERSION_KEY);
  const storedVersion = rawVersion ? parseInt(rawVersion, 10) : 0;

  if (storedVersion === CURRENT_SCHEMA_VERSION && getStorageItem(`${PREFIX}users`)) {
    return;
  }

  // Upgrading from an older schema (e.g. v2 with sample data): clear old sample data and PDFs
  if (storedVersion > 0 && storedVersion < CURRENT_SCHEMA_VERSION) {
    await clearAllPdfFiles();
  }

  // Fresh seed
  const hadPreviousSession =
    typeof window !== "undefined" &&
    window.sessionStorage &&
    window.sessionStorage.getItem("campus_care_v2_session") !== null;

  const seed = await buildSeedData();
  const keys = Object.keys(seed) as CollectionName[];
  for (const key of keys) {
    setStorageItem(`${PREFIX}${key}`, JSON.stringify(seed[key]));
  }
  setStorageItem(SCHEMA_VERSION_KEY, String(CURRENT_SCHEMA_VERSION));
  setStorageItem(TX_VERSION_KEY, "1");

  if (hadPreviousSession && storedVersion < CURRENT_SCHEMA_VERSION) {
    window.sessionStorage.removeItem("campus_care_v2_session");
    reseededNotice = true;
  }
}

export async function ensureStoreReady(): Promise<void> {
  if (!seedingPromise) {
    seedingPromise = runMigrationsIfNeeded().finally(() => {
      seedingPromise = null;
    });
  }
  await seedingPromise;
}

export async function readCollection<K extends CollectionName>(
  name: K
): Promise<SeedDataBundle[K]> {
  await ensureStoreReady();
  const raw = getStorageItem(`${PREFIX}${name}`);
  if (!raw) return [] as SeedDataBundle[K];
  return JSON.parse(raw) as SeedDataBundle[K];
}

export async function withTransaction<K extends CollectionName, R>(
  names: K[],
  fn: (draft: Pick<SeedDataBundle, K>) => Promise<R> | R
): Promise<R> {
  await ensureStoreReady();

  for (let attempt = 0; attempt < 2; attempt++) {
    const startVersion = getTxVersion();
    const draft = {} as Pick<SeedDataBundle, K>;
    const originalRaw = {} as Record<K, string | null>;

    for (const name of names) {
      const raw = getStorageItem(`${PREFIX}${name}`);
      originalRaw[name] = raw;
      draft[name] = (raw ? JSON.parse(raw) : []) as SeedDataBundle[K];
    }

    const result = await fn(draft);

    // Check optimistic concurrency version
    const currentVersion = getTxVersion();
    if (currentVersion !== startVersion) {
      if (attempt === 0) continue; // Retry once
      throw new StoreConflictError();
    }

    // Detect actually changed collections so read-only transactions never trigger store broadcasts
    const serialized = {} as Record<K, string>;
    const changedCollections: K[] = [];
    let totalBytes = 0;
    for (const name of names) {
      const json = JSON.stringify(draft[name]);
      serialized[name] = json;
      totalBytes += json.length * 2; // UTF-16 estimate
      if (json !== originalRaw[name]) {
        changedCollections.push(name);
      }
    }

    if (changedCollections.length === 0) {
      return result;
    }

    // Quota guard (4 MB limit across written collections)
    if (totalBytes > MAX_JSON_BYTES) {
      throw new StoreQuotaError();
    }

    // Commit only changed collections
    for (const name of changedCollections) {
      setStorageItem(`${PREFIX}${name}`, serialized[name]);
    }
    setStorageItem(TX_VERSION_KEY, String(startVersion + 1));
    broadcastUpdate(changedCollections);
    return result;
  }

  throw new StoreConflictError();
}

type SyncRecord = Record<string, unknown>;

function recordTimestamp(item: SyncRecord): number {
  const raw = item.updatedAt ?? item.sentAt ?? item.at ?? item.createdAt;
  if (typeof raw !== "string") return 0;
  const value = Date.parse(raw);
  return Number.isNaN(value) ? 0 : value;
}

/**
 * Merge a server snapshot into local records instead of replacing them.
 * The server may not have a record yet (for example, a change saved while the
 * account or device was offline). Keeping the newer copy, and any local-only
 * record, stops periodic sync from reverting fresh local changes such as a
 * counselor opening a slot.
 */
function mergeRemoteCollection(
  key: CollectionName,
  local: unknown[],
  remote: unknown[]
): unknown[] {
  if (remote.length === 0) return local;

  const merged = new Map<string, SyncRecord>();
  for (const item of remote) {
    if (item && typeof item === "object" && typeof (item as SyncRecord).id === "string") {
      merged.set((item as SyncRecord).id as string, item as SyncRecord);
    }
  }

  for (const item of local) {
    if (!item || typeof item !== "object" || typeof (item as SyncRecord).id !== "string") {
      continue;
    }
    const localRecord = item as SyncRecord;
    const id = localRecord.id as string;
    const remoteRecord = merged.get(id);
    if (!remoteRecord) {
      merged.set(id, localRecord);
      continue;
    }

    const localIsNewer = recordTimestamp(localRecord) > recordTimestamp(remoteRecord);
    const chosen: SyncRecord = { ...(localIsNewer ? localRecord : remoteRecord) };

    if (key === "users") {
      // Server snapshots remove password hashes; keep the local credentials.
      if (!chosen.passwordHash && typeof localRecord.passwordHash === "string" && localRecord.passwordHash) {
        chosen.passwordHash = localRecord.passwordHash;
        chosen.salt = localRecord.salt;
      }
    }
    if (key === "notifications") {
      // Keep a read receipt that the server has not stored yet.
      chosen.readAt = remoteRecord.readAt ?? localRecord.readAt ?? null;
    }

    merged.set(id, chosen);
  }

  return Array.from(merged.values());
}

export async function applyRemoteSnapshot(
  snapshot: Partial<SeedDataBundle>
): Promise<CollectionName[]> {
  await ensureStoreReady();
  const changed: CollectionName[] = [];
  const keys = Object.keys(snapshot) as CollectionName[];
  for (const key of keys) {
    const incoming = snapshot[key];
    if (!Array.isArray(incoming)) continue;
    const existing = getStorageItem(`${PREFIX}${key}`);
    let local: unknown[] = [];
    if (existing) {
      try {
        const parsed = JSON.parse(existing);
        if (Array.isArray(parsed)) local = parsed;
      } catch {
        local = [];
      }
    }
    const merged = mergeRemoteCollection(key, local, incoming);
    const json = JSON.stringify(merged);
    if (json !== existing) {
      setStorageItem(`${PREFIX}${key}`, json);
      changed.push(key);
    }
  }
  if (changed.length > 0) {
    setStorageItem(TX_VERSION_KEY, String(getTxVersion() + 1));
    broadcastUpdate(changed);
  }
  return changed;
}

export async function resetDemoStore(): Promise<void> {
  const keys: CollectionName[] = [
    "users",
    "slots",
    "bookings",
    "notifications",
    "conversations",
    "messages",
    "session_records",
    "documents",
    "resources",
    "roster",
    "audit",
  ];
  for (const key of keys) {
    removeStorageItem(`${PREFIX}${key}`);
  }
  removeStorageItem(SCHEMA_VERSION_KEY);
  removeStorageItem(TX_VERSION_KEY);
  await clearAllPdfFiles();
  await ensureStoreReady();
  broadcastUpdate(keys);
}
