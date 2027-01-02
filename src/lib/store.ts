import { buildSeedData, type SeedDataBundle } from "@/data/sampleData";
import { clearAllPdfFiles } from "@/lib/files";

export type CollectionName = keyof SeedDataBundle;

const PREFIX = "campus_care_v2_";
const SCHEMA_VERSION_KEY = `${PREFIX}schema_version`;
const TX_VERSION_KEY = `${PREFIX}tx_version`;
const DELETED_KEY = `${PREFIX}deleted_records`;
const PENDING_KEY = `${PREFIX}pending_writes`;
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
  removeStorageItem(DELETED_KEY);
  removeStorageItem(PENDING_KEY);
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

    // Track locally deleted records so a later server pull does not bring them back.
    const deletedMap = getDeletedMap();
    let deletedChanged = false;
    const nowIso = new Date().toISOString();
    for (const name of names) {
      const originalValue = originalRaw[name];
      if (!originalValue) continue;
      let originalItems: unknown[] = [];
      try {
        const parsed = JSON.parse(originalValue);
        if (Array.isArray(parsed)) originalItems = parsed;
      } catch {
        continue;
      }
      const currentIds = new Set<string>();
      for (const item of draft[name] as unknown as unknown[]) {
        if (item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string") {
          currentIds.add((item as { id: string }).id);
        }
      }
      for (const item of originalItems) {
        if (!item || typeof item !== "object" || typeof (item as { id?: unknown }).id !== "string") {
          continue;
        }
        const id = (item as { id: string }).id;
        if (!currentIds.has(id)) {
          deletedMap[`${name}:${id}`] = nowIso;
          deletedChanged = true;
        }
      }
      for (const id of currentIds) {
        if (deletedMap[`${name}:${id}`]) {
          delete deletedMap[`${name}:${id}`];
          deletedChanged = true;
        }
      }
    }

    // Track local records created or changed here. Until the server snapshot
    // confirms them, sync keeps these local copies instead of treating them as
    // records deleted by another device. Confirmation compares record content
    // with the snapshot, so it does not depend on the device clock.
    const pendingMap = getPendingMap();
    let pendingChanged = false;
    for (const name of changedCollections) {
      // The server creates its own ids for these collections, so a local id
      // never matches a server row. The server snapshot stays authoritative.
      if (name === "notifications" || name === "audit") continue;
      let originalItems: SyncRecord[] = [];
      try {
        const parsed = originalRaw[name] ? JSON.parse(originalRaw[name] as string) : [];
        if (Array.isArray(parsed)) originalItems = parsed as SyncRecord[];
      } catch {
        originalItems = [];
      }
      const originalSignatures = new Map<string, string>();
      for (const item of originalItems) {
        if (item && typeof item === "object" && typeof item.id === "string") {
          originalSignatures.set(item.id, recordSignature(name, item));
        }
      }
      const draftItems = draft[name] as unknown as SyncRecord[];
      for (const item of draftItems) {
        if (!item || typeof item !== "object" || typeof item.id !== "string") {
          continue;
        }
        const id = item.id;
        const after = recordSignature(name, item);
        const mapKey = `${name}:${id}`;
        const existing = pendingMap[mapKey];
        if (existing) {
          if (existing.after === after) continue;
          pendingMap[mapKey] = { before: existing.before, after };
        } else {
          if (originalSignatures.get(id) === after) continue;
          pendingMap[mapKey] = {
            before: originalSignatures.get(id) ?? null,
            after,
          };
        }
        pendingChanged = true;
      }
    }

    // Commit only changed collections
    for (const name of changedCollections) {
      setStorageItem(`${PREFIX}${name}`, serialized[name]);
    }
    if (deletedChanged) setDeletedMap(deletedMap);
    if (pendingChanged) setPendingMap(pendingMap);
    setStorageItem(TX_VERSION_KEY, String(startVersion + 1));
    broadcastUpdate(changedCollections);
    return result;
  }

  throw new StoreConflictError();
}

type SyncRecord = Record<string, unknown>;

function getDeletedMap(): Record<string, string> {
  const raw = getStorageItem(DELETED_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function setDeletedMap(map: Record<string, string>): void {
  if (Object.keys(map).length === 0) {
    removeStorageItem(DELETED_KEY);
  } else {
    setStorageItem(DELETED_KEY, JSON.stringify(map));
  }
}

type PendingEntry = { before: string | null; after: string };

function parsePendingEntry(value: unknown): PendingEntry | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as { before?: unknown; after?: unknown };
  if (typeof entry.after !== "string") return null;
  return {
    before: typeof entry.before === "string" ? entry.before : null,
    after: entry.after,
  };
}

function getPendingMap(): Record<string, PendingEntry> {
  const raw = getStorageItem(PENDING_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const map: Record<string, PendingEntry> = {};
    for (const [mapKey, value] of Object.entries(parsed)) {
      const entry = parsePendingEntry(value);
      if (entry) map[mapKey] = entry;
    }
    return map;
  } catch {
    return {};
  }
}

function setPendingMap(map: Record<string, PendingEntry>): void {
  if (Object.keys(map).length === 0) {
    removeStorageItem(PENDING_KEY);
  } else {
    setStorageItem(PENDING_KEY, JSON.stringify(map));
  }
}

function recordTimestamp(item: SyncRecord): number {
  const raw = item.updatedAt ?? item.sentAt ?? item.at ?? item.createdAt;
  if (typeof raw !== "string") return 0;
  const value = Date.parse(raw);
  return Number.isNaN(value) ? 0 : value;
}

// Fields that the server rewrites or does not store. They must not take part
// in content comparison between a local pending record and a server record.
const SIGNATURE_IGNORED_FIELDS: Partial<Record<CollectionName, string[]>> = {
  users: ["passwordHash", "salt"],
};

function normalizeForSignature(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeForSignature);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const field of Object.keys(source).sort()) {
      const fieldValue = source[field];
      if (fieldValue === undefined || fieldValue === null) continue;
      out[field] = normalizeForSignature(fieldValue);
    }
    return out;
  }
  return value;
}

/**
 * Content fingerprint for a record. It ignores timestamps (which depend on the
 * device clock) and key order, so a pending local change is confirmed by what
 * the server snapshot contains, not by which timestamp is larger.
 */
function recordSignature(key: CollectionName, record: SyncRecord): string {
  const ignored = new Set<string>([
    "createdAt",
    "updatedAt",
    ...(SIGNATURE_IGNORED_FIELDS[key] ?? []),
  ]);
  const filtered: Record<string, unknown> = {};
  for (const field of Object.keys(record)) {
    if (ignored.has(field)) continue;
    filtered[field] = record[field];
  }
  return JSON.stringify(normalizeForSignature(filtered));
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
  remote: unknown[],
  deletedMap: Record<string, string>,
  pendingMap: Record<string, PendingEntry>
): unknown[] {
  const prefix = `${key}:`;
  const remoteItems = new Map<string, SyncRecord>();
  for (const item of remote) {
    if (item && typeof item === "object" && typeof (item as SyncRecord).id === "string") {
      remoteItems.set((item as SyncRecord).id as string, item as SyncRecord);
    }
  }

  // Clear tombstones that the server has already applied (id gone from server).
  for (const tombstoneKey of Object.keys(deletedMap)) {
    if (tombstoneKey.startsWith(prefix)) {
      const id = tombstoneKey.slice(prefix.length);
      if (!remoteItems.has(id)) delete deletedMap[tombstoneKey];
    }
  }

  const merged = new Map<string, SyncRecord>();
  for (const [id, remoteRecord] of remoteItems) {
    const mapKey = `${prefix}${id}`;
    const tombstone = deletedMap[mapKey];
    if (tombstone) {
      const tombstoneMs = Date.parse(tombstone) || 0;
      if (recordTimestamp(remoteRecord) <= tombstoneMs) {
        // Deleted locally and the server copy is not newer: keep it deleted.
        continue;
      }
      // The server has a newer change than the delete: accept it.
      delete deletedMap[mapKey];
      delete pendingMap[mapKey];
    }

    const pendingEntry = pendingMap[mapKey];
    if (pendingEntry) {
      // Keep the pending marker while the server still has the old version.
      // Otherwise the server applied the change, or another device changed
      // the record; in both cases the server snapshot is authoritative.
      const remoteSignature = recordSignature(key, remoteRecord);
      if (pendingEntry.before === null || remoteSignature !== pendingEntry.before) {
        delete pendingMap[mapKey];
      }
    }
    merged.set(id, remoteRecord);
  }

  for (const item of local) {
    if (!item || typeof item !== "object" || typeof (item as SyncRecord).id !== "string") {
      continue;
    }
    const localRecord = item as SyncRecord;
    const id = localRecord.id as string;
    const mapKey = `${prefix}${id}`;
    if (deletedMap[mapKey]) continue;
    const remoteRecord = merged.get(id);
    const pendingEntry = pendingMap[mapKey];

    if (!remoteRecord) {
      // Keep a local change that the server has not accepted yet. A record
      // that is not pending and is missing from the server was deleted on
      // another device, so leave it out here too.
      if (pendingEntry) {
        merged.set(id, localRecord);
      }
      continue;
    }

    if (pendingEntry) {
      // Server still has the old version; keep the newer local change.
      merged.set(id, localRecord);
      continue;
    }

    // Server snapshot is authoritative. Keep only fields the server does not
    // store, or has not stored yet.
    const chosen: SyncRecord = { ...remoteRecord };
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

  // Drop pending markers for this collection whose record no longer exists.
  const mergedIds = new Set(merged.keys());
  for (const mapKey of Object.keys(pendingMap)) {
    if (mapKey.startsWith(prefix) && !mergedIds.has(mapKey.slice(prefix.length))) {
      delete pendingMap[mapKey];
    }
  }

  return Array.from(merged.values());
}

export async function applyRemoteSnapshot(
  snapshot: Partial<SeedDataBundle>
): Promise<CollectionName[]> {
  await ensureStoreReady();
  const changed: CollectionName[] = [];
  const keys = Object.keys(snapshot) as CollectionName[];
  const deletedMap = getDeletedMap();
  const deletedBefore = JSON.stringify(deletedMap);
  const pendingMap = getPendingMap();
  const pendingBefore = JSON.stringify(pendingMap);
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
    const merged = mergeRemoteCollection(key, local, incoming, deletedMap, pendingMap);
    const json = JSON.stringify(merged);
    if (json !== existing) {
      setStorageItem(`${PREFIX}${key}`, json);
      changed.push(key);
    }
  }
  if (JSON.stringify(deletedMap) !== deletedBefore) setDeletedMap(deletedMap);
  if (JSON.stringify(pendingMap) !== pendingBefore) setPendingMap(pendingMap);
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
  removeStorageItem(DELETED_KEY);
  removeStorageItem(PENDING_KEY);
  await clearAllPdfFiles();
  await ensureStoreReady();
  broadcastUpdate(keys);
}
