import { supabase } from "@/integrations/supabase/client";
import {
  getMessageQueue,
  syncMessageQueue,
  enqueueOutgoingMessage,
  getUnreadMessageCount,
  markMessageRead,
  updateUserPresence,
  getUserPresence,
  subscribeToUserPresence,
  subscribeToCounselorNotifications,
  broadcastPresence,
  broadcastCounselorAlert,
  type MessageQueueItem,
  type UserPresence,
} from "@/lib/supabaseApi";
import { getCurrentUser } from "@/lib/auth";
import { toast } from "sonner";

const SYNC_INTERVAL_MS = 30000; // 30 seconds
const LOCAL_CACHE_KEY_PREFIX = "campus_care_msg_cache_";
const MAX_CACHED_MESSAGES = 100;

let syncIntervalId: number | null = null;
let isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
let isVisible = typeof document !== "undefined" ? !document.hidden : true;
let presenceHeartbeatId: number | null = null;
let presenceSubscriptions = new Map<string, () => void>();
let counselorNotifSubscription: (() => void) | null = null;

export type SyncStatus = "synced" | "syncing" | "pending";
export type OfflineSyncState = {
  isOnline: boolean;
  syncStatus: SyncStatus;
  pendingCount: number;
};

const listeners = new Set<(state: OfflineSyncState) => void>();

function notifyListeners() {
  const state: OfflineSyncState = {
    isOnline,
    syncStatus: getSyncStatus(),
    pendingCount: pendingQueueSize,
  };
  listeners.forEach((fn) => fn(state));
}

let pendingQueueSize = 0;
let syncStatus: SyncStatus = "synced";

function getSyncStatus(): SyncStatus {
  if (syncStatus === "syncing") return "syncing";
  if (pendingQueueSize > 0) return "pending";
  return "synced";
}

export function subscribeToSyncState(listener: (state: OfflineSyncState) => void): () => void {
  listeners.add(listener);
  // Send current state immediately
  listener({
    isOnline,
    syncStatus: getSyncStatus(),
    pendingCount: pendingQueueSize,
  });
  return () => {
    listeners.delete(listener);
  };
}

export function getOfflineSyncState(): OfflineSyncState {
  return {
    isOnline,
    syncStatus: getSyncStatus(),
    pendingCount: pendingQueueSize,
  };
}

/**
 * Cache messages locally for offline access.
 */
export function cacheMessages(conversationId: string, messages: any[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const key = `${LOCAL_CACHE_KEY_PREFIX}${conversationId}`;
    const recent = messages.slice(-MAX_CACHED_MESSAGES);
    window.localStorage.setItem(key, JSON.stringify(recent));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Get cached messages for a conversation.
 */
export function getCachedMessages(conversationId: string): any[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const key = `${LOCAL_CACHE_KEY_PREFIX}${conversationId}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/**
 * Initialize offline sync: start heartbeat, online/offline listeners, sync interval.
 */
export function initOfflineSync(): () => void {
  const user = getCurrentUser();
  if (!user || !user.id) {
    return () => {};
  }

  // Set initial presence
  void updateUserPresence(user.id, "online").catch(() => {});

  // Start presence heartbeat (every 30 seconds)
  presenceHeartbeatId = window.setInterval(() => {
    if (isOnline) {
      void updateUserPresence(user.id, "online").catch(() => {});
    }
  }, SYNC_INTERVAL_MS);

  // Online/offline detection
  const handleOnline = () => {
    isOnline = true;
    notifyListeners();
    void syncQueue();
    void updateUserPresence(user.id, "online").catch(() => {});
  };

  const handleOffline = () => {
    isOnline = false;
    notifyListeners();
    toast.warning("You are offline. Messages will be queued and sent when you reconnect.", {
      description: "Go back online to send pending messages.",
    });
  };

  // Visibility change - sync on focus
  const handleVisibilityChange = () => {
    isVisible = !document.hidden;
    if (isVisible && isOnline) {
      void syncQueue();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  // Start sync interval
  syncIntervalId = window.setInterval(() => {
    if (isOnline && isVisible) {
      void syncQueue();
    }
  }, SYNC_INTERVAL_MS);

  // Initial sync
  void syncQueue();

  return () => {
    if (presenceHeartbeatId !== null) {
      window.clearInterval(presenceHeartbeatId);
      presenceHeartbeatId = null;
    }
    if (syncIntervalId !== null) {
      window.clearInterval(syncIntervalId);
      syncIntervalId = null;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange as EventListener);
    }
    // Clean up presence subscriptions
    presenceSubscriptions.forEach((unsub) => unsub());
    presenceSubscriptions.clear();
    if (counselorNotifSubscription) {
      counselorNotifSubscription();
      counselorNotifSubscription = null;
    }
    listeners.clear();
  };
}

/**
 * Sync the message queue: push unsynced messages to server.
 */
async function syncQueue(): Promise<void> {
  if (!isOnline) return;
  syncStatus = "syncing";
  notifyListeners();

  try {
    await syncMessageQueue();
    // Refresh pending count
    const queue = await getMessageQueue();
    pendingQueueSize = queue.length;
    syncStatus = "synced";
  } catch (err) {
    syncStatus = "pending";
    console.error("[offlineSync] Sync failed:", err);
  } finally {
    notifyListeners();
  }
}

/**
 * Send a message, queuing it locally if offline.
 */
export async function sendMessageWithOfflineSupport(
  conversationId: string,
  senderId: string,
  body: string,
  onSend: (messageId: string) => void
): Promise<void> {
  const trimmed = body.trim();
  if (!trimmed) return;

  const user = getCurrentUser();
  if (!user || !user.id) return;

  const nowIso = new Date().toISOString();
  const messageId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  if (!isOnline) {
    // Queue locally
    await enqueueOutgoingMessage(conversationId, senderId, trimmed);
    pendingQueueSize += 1;
    syncStatus = "pending";
    notifyListeners();
    onSend(messageId);
    return;
  }

  try {
    // Import sendMessage dynamically to avoid circular dependency
    const { sendMessage } = await import("@/lib/api");
    const newMsg = await sendMessage(user.id, conversationId, trimmed);
    onSend(newMsg.id);

    // Broadcast to other participants
    const { broadcastRealtimeMessage } = await import("@/lib/supabaseApi");
    await broadcastRealtimeMessage(conversationId, newMsg).catch(() => {});

    // Notify counselor if sender is a student
    const senderUser = getCurrentUser();
    if (senderUser?.role === "student") {
      // Find counselor from conversation - we'd need to look it up
      // For now, just broadcast presence
    }
  } catch (err) {
    // Fall back to queueing
    await enqueueOutgoingMessage(conversationId, senderId, trimmed);
    pendingQueueSize += 1;
    syncStatus = "pending";
    notifyListeners();
    onSend(messageId);
    toast.error("Message queued. Will send when back online.");
  }
}

/**
 * Subscribe to presence for a list of users (e.g., counselor's students).
 */
export function subscribeToMultiplePresence(
  userIds: string[],
  onChange: (userId: string, presence: UserPresence) => void
): () => void {
  const unsubscribes: (() => void)[] = [];

  for (const userId of userIds) {
    const unsub = subscribeToUserPresence(userId, (presence) => {
      onChange(userId, presence);
    });
    unsubscribes.push(unsub);
    presenceSubscriptions.set(userId, unsub);
  }

  return () => {
    unsubscribes.forEach((unsub) => unsub());
    unsubscribes.length = 0;
    for (const userId of userIds) {
      presenceSubscriptions.delete(userId);
    }
  };
}

/**
 * Subscribe to counselor-wide notifications for new messages.
 */
export function subscribeToCounselorAlerts(
  counselorId: string,
  onNewMessage: (conversationId: string, senderName: string, preview: string) => void
): () => void {
  const unsub = subscribeToCounselorNotifications(counselorId, onNewMessage);
  counselorNotifSubscription = unsub;
  return unsub;
}

/**
 * Broadcast presence status on a conversation channel.
 */
export function broadcastUserPresence(
  conversationId: string,
  userId: string,
  userName: string,
  status: "online" | "offline" | "away"
): Promise<void> {
  return broadcastPresence(conversationId, userId, userName, status);
}

/**
 * Broadcast a new message alert to a counselor.
 */
export function alertCounselorNewMessage(
  counselorId: string,
  conversationId: string,
  senderName: string,
  preview: string
): Promise<void> {
  return broadcastCounselorAlert(counselorId, conversationId, senderName, preview);
}

export { isOnline };
export { SYNC_INTERVAL_MS };
