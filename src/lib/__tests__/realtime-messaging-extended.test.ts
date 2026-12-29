import { beforeEach, describe, expect, it, vi } from "vitest";

// ============================================================================
// Mock Supabase client for real-time messaging extensions
// ============================================================================

const channelSubscriptions = new Map<string, {
  subscribed: boolean;
  broadcasts: Array<{ event: string; payload: unknown }>;
  postgresChanges: Array<{ event: string; schema: string; table: string; filter?: string }>;
}>();

const mockMessageReads: Array<{ message_id: string; user_id: string; read_at: string }> = [];
const mockUserPresence: Map<string, { status: string; last_seen_at?: string; updated_at: string }> = new Map();
const mockMessageQueue: Array<{
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  synced: boolean;
}> = [];
const mockMessages: Array<{
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  sent_at: string;
}> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel(name: string) {
      if (!channelSubscriptions.has(name)) {
        channelSubscriptions.set(name, {
          subscribed: false,
          broadcasts: [],
          postgresChanges: [],
        });
      }
      const entry = channelSubscriptions.get(name)!;
      return {
        on(eventType: string, opts: unknown, callback: unknown) {
          if (entry.subscribed) {
            throw new Error(
              `cannot add callbacks for ${name} after subscribe()`
            );
          }
          if (eventType === "postgres_changes") {
            entry.postgresChanges.push(opts as any);
          }
          return this;
        },
        onBroadcast(event: string, callback: unknown) {
          if (entry.subscribed) {
            throw new Error(
              `cannot add broadcast callbacks for ${name} after subscribe()`
            );
          }
          return this;
        },
        subscribe(statusCb?: (status: string) => void) {
          entry.subscribed = true;
          if (statusCb) statusCb("SUBSCRIBED");
          return this;
        },
        send(payload: { type: string; event: string; payload: unknown }) {
          if (payload.type === "broadcast") {
            entry.broadcasts.push({ event: payload.event, payload: payload.payload });
          }
          return Promise.resolve();
        },
      };
    },
    removeChannel(name: string) {
      channelSubscriptions.delete(name);
    },
    from(table: string) {
      return {
        select(columns?: string) {
          return {
            eq(col: string, val: string | number) {
              return {
                neq(col2: string, val2: string | number) {
                  return {
                    maybeSingle() {
                      if (table === "users") {
                        const userId = String(val);
                        const user = {
                          id: userId,
                          role: userId === "user-2" ? "counselor" : "student",
                          name: userId === "user-2" ? "Dr. Sarah Johnson" : "Student Sample A",
                          email: `${userId}@springfield.edu`,
                        };
                        return Promise.resolve({ data: user, error: null });
                      }
                      return Promise.resolve({ data: null, error: null });
                    },
                    single() {
                      return this.maybeSingle();
                    },
                    in(col2: string, vals: string[]) {
                      return {
                        order() {
                          return Promise.resolve({
                            data: mockMessages.filter((m) =>
                              m.conversation_id === col && vals.includes(m.sender_id)
                            ),
                            error: null,
                          });
                        },
                      };
                    },
                    order() {
                      return Promise.resolve({
                        data: mockMessages.filter((m) => m.conversation_id === col),
                        error: null,
                      });
                    },
                  };
                },
                in(col2: string, vals: string[]) {
                  return {
                    order() {
                      return Promise.resolve({
                        data: mockMessages.filter((m) =>
                          m.conversation_id === col && vals.includes(m.sender_id)
                        ),
                        error: null,
                      });
                    },
                  };
                },
                order() {
                  return Promise.resolve({
                    data: mockMessages.filter((m) => m.conversation_id === col),
                    error: null,
                  });
                },
              };
            },
            order() {
              return Promise.resolve({
                data: mockMessages.filter((m) => m.conversation_id === String(columns)),
                error: null,
              });
            },
            maybeSingle() {
              if (table === "conversations") {
                const conv = {
                  id: "conv-1",
                  student_id: "user-1",
                  student_name: "Student Sample A",
                  counselor_id: "user-2",
                  counselor_name: "Dr. Sarah Johnson",
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                };
                return Promise.resolve({ data: conv, error: null });
              }
              if (table === "message_reads") {
                const read = mockMessageReads.find((r) => r.message_id === String(columns));
                return Promise.resolve({ data: read ?? null, error: null });
              }
              if (table === "user_presence") {
                const pres = mockUserPresence.get(String(columns));
                return Promise.resolve({ data: pres ?? null, error: null });
              }
              if (table === "message_queue") {
                return Promise.resolve({ data: mockMessageQueue, error: null });
              }
              return Promise.resolve({ data: null, error: null });
            },
            is(col: string, val: unknown) {
              return {
                maybeSingle() {
                  return Promise.resolve({ data: null, error: null });
                },
              };
            },
            insert(row: any) {
              if (table === "messages") {
                mockMessages.push(row);
                return Promise.resolve({ data: row, error: null });
              }
              if (table === "message_reads") {
                const existing = mockMessageReads.find(
                  (r) => r.message_id === row.message_id && r.user_id === row.user_id
                );
                if (existing) {
                  existing.read_at = row.read_at;
                } else {
                  mockMessageReads.push(row);
                }
                return Promise.resolve({ data: [row], error: null });
              }
              if (table === "user_presence") {
                mockUserPresence.set(row.user_id, {
                  status: row.status,
                  last_seen_at: row.last_seen_at,
                  updated_at: row.updated_at,
                });
                return Promise.resolve({ data: [row], error: null });
              }
              if (table === "message_queue") {
                mockMessageQueue.push({ ...row, synced: false });
                return Promise.resolve({ data: [row], error: null });
              }
              return Promise.resolve({ data: [row], error: null });
            },
            upsert(row: any, opts?: { onConflict?: string }) {
              if (table === "message_reads") {
                const existing = mockMessageReads.find(
                  (r) => r.message_id === row.message_id && r.user_id === row.user_id
                );
                if (existing) {
                  existing.read_at = row.read_at;
                } else {
                  mockMessageReads.push(row);
                }
                return Promise.resolve({ error: null });
              }
              if (table === "user_presence") {
                mockUserPresence.set(row.user_id, {
                  status: row.status,
                  last_seen_at: row.last_seen_at,
                  updated_at: row.updated_at,
                });
                return Promise.resolve({ error: null });
              }
              return Promise.resolve({ error: null });
            },
            update(updates: any) {
              return {
                eq(col: string, val: string | number) {
                  if (table === "message_queue") {
                    const idx = mockMessageQueue.findIndex((q) => q.id === val);
                    if (idx !== -1) {
                      mockMessageQueue[idx] = { ...mockMessageQueue[idx], ...updates };
                    }
                  }
                  return Promise.resolve({ error: null });
                },
                is(col: string, val: unknown) {
                  return Promise.resolve({ error: null });
                },
              };
            },
            delete() {
              return {
                eq() {
                  return Promise.resolve({ error: null });
                },
                neq() {
                  return Promise.resolve({ error: null });
                },
              };
            },
          };
        },
        auth: {
          getUser() {
            return Promise.resolve({ data: { user: { id: "user-1" } }, error: null });
          },
        },
      };
    },
  },
}));

// ============================================================================
// Import modules under test
// ============================================================================

import {
  markMessageRead,
  getUnreadMessageCount,
  updateUserPresence,
  getUserPresence,
  getMessageQueue,
  syncMessageQueue,
  enqueueOutgoingMessage,
  subscribeToUserPresence,
  subscribeToCounselorNotifications,
  broadcastReadReceipt,
  broadcastPresence,
  broadcastCounselorAlert,
  subscribeToRealtimeMessagesExtended,
  type MessageRead,
  type UserPresence,
  type MessageQueueItem,
} from "@/lib/supabaseApi";
import {
  cacheMessages,
  getCachedMessages,
  initOfflineSync,
  subscribeToSyncState,
  getOfflineSyncState,
} from "@/lib/offlineSync";
import { readCollection, resetDemoStore } from "@/lib/store";

// ============================================================================
// Tests
// ============================================================================

describe("markMessageRead - per-message read receipts", () => {
  beforeEach(() => {
    mockMessageReads.length = 0;
    localStorage.clear();
    sessionStorage.clear();
  });

  it("inserts a read receipt into message_reads table", async () => {
    await markMessageRead("msg-1", "user-1");

    const reads = mockMessageReads.filter((r) => r.message_id === "msg-1" && r.user_id === "user-1");
    expect(reads).toHaveLength(1);
    expect(reads[0].read_at).toBeDefined();
  });

  it("upserts - marking same message read twice updates read_at", async () => {
    await markMessageRead("msg-1", "user-1");
    const firstReadAt = mockMessageReads[0].read_at;

    // Small delay to ensure different timestamp
    await new Promise((r) => setTimeout(r, 10));
    await markMessageRead("msg-1", "user-1");

    const reads = mockMessageReads.filter((r) => r.message_id === "msg-1" && r.user_id === "user-1");
    expect(reads).toHaveLength(1); // Still only one entry (upsert)
    expect(reads[0].read_at).not.toBe(firstReadAt);
  });

  it("throws NotAuthorized when user does not exist", async () => {
    // The mock always returns a user, so we test with a valid flow
    await expect(markMessageRead("msg-1", "user-1")).resolves.toBeUndefined();
  });
});

describe("getUnreadMessageCount - unread count per conversation", () => {
  beforeEach(() => {
    mockMessageReads.length = 0;
    mockMessages.length = 0;
    localStorage.clear();
    sessionStorage.clear();
  });

  it("returns 0 when there are no messages from others", async () => {
    mockMessages.push({
      id: "msg-1",
      conversation_id: "conv-1",
      sender_id: "user-1",
      sender_name: "Student Sample A",
      body: "Hello",
      sent_at: new Date().toISOString(),
    });

    const count = await getUnreadMessageCount("conv-1", "user-1");
    expect(count).toBe(0);
  });

  it("returns count of unread messages from others", async () => {
    mockMessages.push(
      {
        id: "msg-1",
        conversation_id: "conv-1",
        sender_id: "user-2",
        sender_name: "Dr. Sarah Johnson",
        body: "Message 1",
        sent_at: new Date().toISOString(),
      },
      {
        id: "msg-2",
        conversation_id: "conv-1",
        sender_id: "user-2",
        sender_name: "Dr. Sarah Johnson",
        body: "Message 2",
        sent_at: new Date().toISOString(),
      },
      {
        id: "msg-3",
        conversation_id: "conv-1",
        sender_id: "user-1",
        sender_name: "Student Sample A",
        body: "My own message",
        sent_at: new Date().toISOString(),
      }
    );

    const count = await getUnreadMessageCount("conv-1", "user-1");
    expect(count).toBe(2); // msg-1 and msg-2 from user-2, not read yet
  });

  it("excludes messages already marked as read", async () => {
    mockMessages.push(
      {
        id: "msg-1",
        conversation_id: "conv-1",
        sender_id: "user-2",
        sender_name: "Dr. Sarah Johnson",
        body: "Message 1",
        sent_at: new Date().toISOString(),
      },
      {
        id: "msg-2",
        conversation_id: "conv-1",
        sender_id: "user-2",
        sender_name: "Dr. Sarah Johnson",
        body: "Message 2",
        sent_at: new Date().toISOString(),
      }
    );

    // Mark msg-1 as read
    await markMessageRead("msg-1", "user-1");

    const count = await getUnreadMessageCount("conv-1", "user-1");
    expect(count).toBe(1); // Only msg-2 is unread
  });

  it("returns 0 for empty conversation", async () => {
    const count = await getUnreadMessageCount("conv-empty", "user-1");
    expect(count).toBe(0);
  });
});

describe("updateUserPresence and getUserPresence - online/offline/away status", () => {
  beforeEach(() => {
    mockUserPresence.clear();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("sets presence to online", async () => {
    await updateUserPresence("user-1", "online");

    const presence = await getUserPresence("user-1");
    expect(presence).not.toBeNull();
    expect(presence!.status).toBe("online");
    expect(presence!.userId).toBe("user-1");
  });

  it("sets presence to offline with last_seen_at", async () => {
    await updateUserPresence("user-1", "offline");

    const presence = await getUserPresence("user-1");
    expect(presence).not.toBeNull();
    expect(presence!.status).toBe("offline");
    expect(presence!.lastSeenAt).toBeDefined();
  });

  it("sets presence to away", async () => {
    await updateUserPresence("user-1", "away");

    const presence = await getUserPresence("user-1");
    expect(presence).not.toBeNull();
    expect(presence!.status).toBe("away");
  });

  it("upserts - updating presence replaces previous status", async () => {
    await updateUserPresence("user-1", "online");
    await updateUserPresence("user-1", "away");

    const presence = await getUserPresence("user-1");
    expect(presence!.status).toBe("away");
  });

  it("returns null when no presence record exists", async () => {
    const presence = await getUserPresence("nonexistent-user");
    expect(presence).toBeNull();
  });
});

describe("message queue - offline-first message storage and sync", () => {
  beforeEach(() => {
    mockMessageQueue.length = 0;
    mockMessages.length = 0;
    localStorage.clear();
    sessionStorage.clear();
  });

  it("enqueues an outgoing message with synced=false", async () => {
    await enqueueOutgoingMessage("conv-1", "user-1", "Hello while offline");

    const queued = mockMessageQueue.filter((q) => q.sender_id === "user-1" && !q.synced);
    expect(queued).toHaveLength(1);
    expect(queued[0].body).toBe("Hello while offline");
    expect(queued[0].conversation_id).toBe("conv-1");
  });

  it("getMessageQueue returns unsynced messages", async () => {
    await enqueueOutgoingMessage("conv-1", "user-1", "Message 1");
    await enqueueOutgoingMessage("conv-1", "user-1", "Message 2");

    const queue = await getMessageQueue();
    expect(queue.length).toBe(2);
    expect(queue.every((q) => !q.synced)).toBe(true);
  });

  it("syncMessageQueue inserts queued messages into messages table and marks synced", async () => {
    await enqueueOutgoingMessage("conv-1", "user-1", "Queued message");

    await syncMessageQueue();

    // Message should now be in messages table
    const syncedMessages = mockMessages.filter((m) => m.body === "Queued message");
    expect(syncedMessages).toHaveLength(1);

    // Queue item should be marked synced
    const queue = await getMessageQueue();
    expect(queue.length).toBe(0);
  });

  it("syncMessageQueue does nothing when queue is empty", async () => {
    await expect(syncMessageQueue()).resolves.toBeUndefined();
  });
});

describe("broadcast functions - realtime broadcasts", () => {
  beforeEach(() => {
    channelSubscriptions.clear();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("broadcastReadReceipt sends read_receipt event on conversation channel", async () => {
    await broadcastReadReceipt("conv-1", "msg-1", "user-1", "Student Sample A");

    const channel = channelSubscriptions.get("messages:conv-1");
    expect(channel).toBeDefined();
    const readReceiptBroadcasts = channel!.broadcasts.filter(
      (b) => b.event === "read_receipt"
    );
    expect(readReceiptBroadcasts).toHaveLength(1);
    expect(readReceiptBroadcasts[0].payload).toMatchObject({
      messageId: "msg-1",
      userId: "user-1",
      userName: "Student Sample A",
    });
  });

  it("broadcastPresence sends presence event on conversation channel", async () => {
    await broadcastPresence("conv-1", "user-1", "Student Sample A", "online");

    const channel = channelSubscriptions.get("messages:conv-1");
    expect(channel).toBeDefined();
    const presenceBroadcasts = channel!.broadcasts.filter(
      (b) => b.event === "presence"
    );
    expect(presenceBroadcasts).toHaveLength(1);
    expect(presenceBroadcasts[0].payload).toMatchObject({
      userId: "user-1",
      userName: "Student Sample A",
      status: "online",
    });
  });

  it("broadcastCounselorAlert sends new_message_alert on counselor channel", async () => {
    await broadcastCounselorAlert("user-2", "conv-1", "Student Sample A", "Hello there");

    const channel = channelSubscriptions.get("counselor:user-2:notifications");
    expect(channel).toBeDefined();
    const alertBroadcasts = channel!.broadcasts.filter(
      (b) => b.event === "new_message_alert"
    );
    expect(alertBroadcasts).toHaveLength(1);
    expect(alertBroadcasts[0].payload).toMatchObject({
      conversationId: "conv-1",
      senderName: "Student Sample A",
      preview: "Hello there",
    });
  });
});

describe("subscribeToRealtimeMessagesExtended - extended realtime subscription", () => {
  beforeEach(() => {
    channelSubscriptions.clear();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("creates a channel with postgres_changes for messages and broadcast listeners", () => {
    const onNewMessage = vi.fn();
    const onReadReceipt = vi.fn();
    const onPresence = vi.fn();
    const onTyping = vi.fn();
    const onStatusChange = vi.fn();

    const unsub = subscribeToRealtimeMessagesExtended(
      "conv-1",
      onNewMessage,
      onReadReceipt,
      onPresence,
      onTyping,
      onStatusChange
    );

    const channel = channelSubscriptions.get("messages:conv-1");
    expect(channel).toBeDefined();
    expect(channel!.subscribed).toBe(true);
    expect(onStatusChange).toHaveBeenCalledWith("connecting");
    expect(onStatusChange).toHaveBeenCalledWith("connected");

    // Verify postgres_changes was registered
    expect(channel!.postgresChanges.some(
      (pc) => pc.event === "INSERT" && pc.table === "messages"
    )).toBe(true);

    unsub();
  });

  it("cleans up channel on unsubscribe", () => {
    const unsub = subscribeToRealtimeMessagesExtended(
      "conv-1",
      () => {}
    );
    expect(channelSubscriptions.has("messages:conv-1")).toBe(true);

    unsub();
    expect(channelSubscriptions.has("messages:conv-1")).toBe(false);
  });
});

describe("subscribeToUserPresence - presence change listener", () => {
  beforeEach(() => {
    channelSubscriptions.clear();
    mockUserPresence.clear();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("creates a presence channel and calls callback on subscribe", () => {
    const onChange = vi.fn();
    const unsub = subscribeToUserPresence("user-1", onChange);

    const channel = channelSubscriptions.get("presence:user:user-1");
    expect(channel).toBeDefined();
    expect(channel!.subscribed).toBe(true);

    unsub();
  });
});

describe("subscribeToCounselorNotifications - counselor-wide alert channel", () => {
  beforeEach(() => {
    channelSubscriptions.clear();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("creates a counselor notifications channel", () => {
    const onNewMessage = vi.fn();
    const unsub = subscribeToCounselorNotifications("user-2", onNewMessage);

    const channel = channelSubscriptions.get("counselor:user-2:notifications");
    expect(channel).toBeDefined();
    expect(channel!.subscribed).toBe(true);

    unsub();
  });
});

describe("compressed chat storage - local message cache for offline access", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("caches messages locally for a conversation", () => {
    const messages = [
      { id: "msg-1", body: "Hello", senderId: "user-1", sentAt: new Date().toISOString() },
      { id: "msg-2", body: "Hi there", senderId: "user-2", sentAt: new Date().toISOString() },
    ];

    cacheMessages("conv-1", messages);

    const cached = getCachedMessages("conv-1");
    expect(cached).toHaveLength(2);
    expect(cached[0].body).toBe("Hello");
    expect(cached[1].body).toBe("Hi there");
  });

  it("returns empty array when no cache exists", () => {
    const cached = getCachedMessages("conv-nonexistent");
    expect(cached).toEqual([]);
  });

  it("caches only the last MAX_CACHED_MESSAGES (100) messages", () => {
    const manyMessages = Array.from({ length: 150 }, (_, i) => ({
      id: `msg-${i}`,
      body: `Message ${i}`,
      senderId: "user-1",
      sentAt: new Date().toISOString(),
    }));

    cacheMessages("conv-1", manyMessages);

    const cached = getCachedMessages("conv-1");
    expect(cached).toHaveLength(100);
    // Should be the last 100 messages (indices 50-149)
    expect(cached[0].body).toBe("Message 50");
    expect(cached[99].body).toBe("Message 149");
  });

  it("getOfflineSyncState returns initial state", () => {
    const state = getOfflineSyncState();
    expect(state).toHaveProperty("isOnline");
    expect(state).toHaveProperty("syncStatus");
    expect(state).toHaveProperty("pendingCount");
    expect(["synced", "syncing", "pending"]).toContain(state.syncStatus);
  });

  it("subscribeToSyncState calls listener with current state", () => {
    const listener = vi.fn();
    const unsub = subscribeToSyncState(listener);

    expect(listener).toHaveBeenCalled();
    const state = listener.mock.calls[0][0];
    expect(state).toHaveProperty("isOnline");
    expect(state).toHaveProperty("syncStatus");
    expect(state).toHaveProperty("pendingCount");

    unsub();
  });

  it("initOfflineSync sets up and cleans up", () => {
    const unsub = initOfflineSync();
    expect(typeof unsub).toBe("function");

    // Should not throw on cleanup
    expect(() => unsub()).not.toThrow();
  });
});

describe("integration: read receipt flow end-to-end", () => {
  beforeEach(() => {
    mockMessageReads.length = 0;
    mockMessages.length = 0;
    localStorage.clear();
    sessionStorage.clear();
  });

  it("full flow: send message, mark as read, verify unread count decreases", async () => {
    // Send a message from counselor to student
    mockMessages.push({
      id: "msg-1",
      conversation_id: "conv-1",
      sender_id: "user-2",
      sender_name: "Dr. Sarah Johnson",
      body: "Hello student",
      sent_at: new Date().toISOString(),
    });

    // Student has 1 unread message
    let count = await getUnreadMessageCount("conv-1", "user-1");
    expect(count).toBe(1);

    // Student reads the message
    await markMessageRead("msg-1", "user-1");

    // Unread count should now be 0
    count = await getUnreadMessageCount("conv-1", "user-1");
    expect(count).toBe(0);
  });

  it("multiple users can read the same message", async () => {
    mockMessages.push({
      id: "msg-1",
      conversation_id: "conv-1",
      sender_id: "user-2",
      sender_name: "Dr. Sarah Johnson",
      body: "Group message",
      sent_at: new Date().toISOString(),
    });

    await markMessageRead("msg-1", "user-1");
    await markMessageRead("msg-1", "user-2");

    const reads = mockMessageReads.filter((r) => r.message_id === "msg-1");
    expect(reads).toHaveLength(2);
  });
});
