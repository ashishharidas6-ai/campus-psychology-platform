import { toast } from "sonner";

const SESSION_CHANNEL = "campus_care_session";
const TAB_ID_KEY = "campus_care_tab_id";
const HEARTBEAT_INTERVAL_MS = 25000; // 25 seconds
const SESSION_TTL_MS = 10 * 60 * 1000; // 10 minutes

export type SessionStatus = "active" | "ended" | "expired";

export interface UserSession {
  id: string;
  userId: string;
  tabId: string;
  userAgent: string | null;
  status: SessionStatus;
  createdAt: string;
  lastHeartbeat: string;
  expiresAt: string;
}

export interface SessionEvent {
  type:
    | "session:registered"
    | "session:heartbeat"
    | "session:ended"
    | "session:conflict"
    | "session:kicked";
  tabId: string;
  userId: string;
  timestamp: string;
  sessions?: UserSession[];
}

type SessionListener = (event: SessionEvent) => void;

let tabId: string | null = null;
let channel: BroadcastChannel | null = null;
const listeners = new Set<SessionListener>();
let heartbeatTimer: number | null = null;
let currentUserId: string | null = null;
let isRegistered = false;

function getTabId(): string {
  if (tabId) return tabId;
  if (typeof window !== "undefined" && window.sessionStorage) {
    const stored = window.sessionStorage.getItem(TAB_ID_KEY);
    if (stored) {
      tabId = stored;
      return tabId;
    }
  }
  tabId = `tab-${crypto.randomUUID()}`;
  if (typeof window !== "undefined" && window.sessionStorage) {
    window.sessionStorage.setItem(TAB_ID_KEY, tabId);
  }
  return tabId;
}

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel(SESSION_CHANNEL);
  }
  return channel;
}

function emit(event: Omit<SessionEvent, "timestamp"> & { timestamp?: string }): void {
  const bc = getChannel();
  const payload: SessionEvent = {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  };
  bc?.postMessage(payload);
  listeners.forEach((listener) => listener(payload));
}

export function getCurrentTabId(): string {
  return getTabId();
}

export function subscribeToSessions(listener: SessionListener): () => void {
  listeners.add(listener);
  const bc = getChannel();
  const onMessage = (event: MessageEvent) => {
    if (event.data?.type && event.data.type.startsWith("session:")) {
      listener(event.data as SessionEvent);
    }
  };
  bc?.addEventListener("message", onMessage);
  return () => {
    listeners.delete(listener);
    bc?.removeEventListener("message", onMessage);
  };
}

/**
 * Register the current tab's session with the server.
 * Should be called after successful sign-in.
 */
export async function registerSession(userId: string): Promise<void> {
  if (typeof window === "undefined") return;
  if (isRegistered && currentUserId === userId) return;

  const id = getTabId();
  currentUserId = userId;
  isRegistered = true;

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : null;

  try {
    const res = await fetch("/api/session/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: userId, tabId: id, userAgent: ua }),
    });
    if (!res.ok) {
      console.warn("[session] Register failed:", res.status);
      return;
    }

    emit({
      type: "session:registered",
      tabId: id,
      userId,
    });

    // Notify other tabs that this user is now active in this tab
    const sessions = await listSessions(userId);
    if (sessions.length > 1) {
      emit({
        type: "session:conflict",
        tabId: id,
        userId,
        sessions,
      });
      toast.info("You are signed in on another tab", {
        description: "Changes made here may affect the other session.",
      });
    }

    startHeartbeat(userId, id);
  } catch (err) {
    console.warn("[session] Register error:", err);
  }
}

/**
 * Send a heartbeat to keep the session alive.
 */
async function sendHeartbeat(userId: string, id: string): Promise<void> {
  try {
    const res = await fetch("/api/session/heartbeat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, tabId: id }),
    });
    if (!res.ok) return;

    emit({
      type: "session:heartbeat",
      tabId: id,
      userId,
    });
  } catch {
    // Ignore transient heartbeat failures
  }
}

function startHeartbeat(userId: string, id: string): void {
  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
  }
  void sendHeartbeat(userId, id);
  heartbeatTimer = window.setInterval(() => {
    void sendHeartbeat(userId, id);
  }, HEARTBEAT_INTERVAL_MS);

  // Also heartbeat when tab regains focus
  const onFocus = () => {
    void sendHeartbeat(userId, id);
  };
  window.addEventListener("focus", onFocus);
  const cleanup = () => {
    window.removeEventListener("focus", onFocus);
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };
  // Store cleanup on the window for unregister to use
  (window as unknown as { __sessionCleanup?: () => void }).__sessionCleanup = cleanup;
}

/**
 * Unregister the current tab's session (e.g. on sign-out).
 */
export async function unregisterSession(): Promise<void> {
  if (!currentUserId || !isRegistered) return;

  const id = getTabId();
  const userId = currentUserId;

  const cleanup = (window as unknown as { __sessionCleanup?: () => void }).__sessionCleanup;
  if (cleanup) cleanup();

  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  try {
    await fetch("/api/session/unregister", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, tabId: id }),
    });
  } catch {
    // Ignore network errors on unregister
  }

  emit({
    type: "session:ended",
    tabId: id,
    userId,
  });

  currentUserId = null;
  isRegistered = false;
}

/**
 * List active sessions for a user from the server.
 */
export async function listSessions(userId: string): Promise<UserSession[]> {
  try {
    const res = await fetch(`/api/sessions/list?userId=${encodeURIComponent(userId)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { sessions?: UserSession[] };
    return data.sessions ?? [];
  } catch {
    return [];
  }
}

/**
 * Get the current tab's session registration status.
 */
export function isSessionRegistered(): boolean {
  return isRegistered;
}

/**
 * Get the current tab id.
 */
export function getTabSessionId(): string {
  return `session-${getTabId()}`;
}

/**
 * Handle a session conflict event from another tab.
 * Shows a toast warning that the same user is active elsewhere.
 */
export function handleSessionConflict(sessions: UserSession[]): void {
  const otherTabs = sessions.filter((s) => s.tabId !== getTabId());
  if (otherTabs.length > 0) {
    toast.warning("Active in another tab", {
      description: `${otherTabs.length} other session(s) active for this account.`,
    });
  }
}
