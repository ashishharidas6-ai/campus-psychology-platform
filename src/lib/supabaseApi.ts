import type {
  MessageItem,
  NotificationItem,
  PublicUser,
  UserRole,
} from "@/data/sampleData";
import { supabase } from "@/integrations/supabase/client";
import { ApiError } from "@/lib/api";
import {
  syncUser,
  syncMessageRead,
  syncUserPresence,
  syncMessageQueueItem,
} from "@/lib/neonSync";

// This module holds Supabase-backed helpers that are NOT part of the main
// app data API (see src/lib/api.ts for slots, bookings, messaging, admin,
// etc., which use the local store + Neon server sync). Here you find:
//   - realtime subscriptions/broadcasts used by the chat UI and notifications
//   - offline message queue and presence helpers
//   - Supabase profile lookup/upsert used during Google sign-in registration

type DbUser = {
  id: string;
  role: string;
  name: string;
  email: string;
  department?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  year?: number | null;
  semester?: number | null;
  batch?: string | null;
  registration_completed?: boolean | null;
  avatar_url?: string | null;
  password_hash: string;
  salt: string;
  must_change_password: boolean;
  failed_attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
};

type DbMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  sent_at: string;
};

type DbNotification = {
  id: string;
  user_id: string;
  type: string;
  message: string;
  booking_id?: string | null;
  read_at: string | null;
  created_at: string;
};

// ============================================================================
// MAPPERS: DB row -> TypeScript interface
// ============================================================================

function toPublicUserFromDb(row: DbUser): PublicUser {
  return {
    id: row.id,
    role: row.role as UserRole,
    name: row.name,
    email: row.email,
    department: row.department ?? undefined,
    firstname: row.firstname ?? undefined,
    lastname: row.lastname ?? undefined,
    year: row.year ?? undefined,
    semester: row.semester ?? undefined,
    batch: row.batch ?? undefined,
    registrationCompleted: row.registration_completed ?? false,
    avatarUrl: row.avatar_url ?? undefined,
    mustChangePassword: row.must_change_password,
    failedAttempts: row.failed_attempts,
    lockedUntil: row.locked_until,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessageFromDb(row: DbMessage): MessageItem {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    body: row.body,
    sentAt: row.sent_at,
  };
}

function toNotificationFromDb(row: DbNotification): NotificationItem {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as NotificationItem["type"],
    message: row.message,
    bookingId: row.booking_id ?? undefined,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================================
// REAL-TIME MESSAGING EXTENSIONS (read receipts, presence, queue)
// ============================================================================

type DbMessageRead = {
  id: string;
  message_id: string;
  user_id: string;
  read_at: string;
};

type DbUserPresence = {
  id: string;
  user_id: string;
  status: string;
  last_seen_at: string;
  updated_at: string;
};

type DbMessageQueue = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  synced: boolean;
};

export interface MessageRead {
  id: string;
  messageId: string;
  userId: string;
  readAt: string;
}

export interface UserPresence {
  id: string;
  userId: string;
  status: "online" | "offline" | "away";
  lastSeenAt: string;
  updatedAt: string;
}

export interface MessageQueueItem {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  synced: boolean;
}

function toMessageReadFromDb(row: DbMessageRead): MessageRead {
  return {
    id: row.id,
    messageId: row.message_id,
    userId: row.user_id,
    readAt: row.read_at,
  };
}

function toUserPresenceFromDb(row: DbUserPresence): UserPresence {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status as "online" | "offline" | "away",
    lastSeenAt: row.last_seen_at,
    updatedAt: row.updated_at,
  };
}

function toMessageQueueFromDb(row: DbMessageQueue): MessageQueueItem {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: row.created_at,
    synced: row.synced,
  };
}

/**
 * Mark a single message as read by a user.
 */
export async function markMessageRead(
  messageId: string,
  userId: string
): Promise<void> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    // User may exist only in the local store; message-read sync is best-effort.
    return;
  }

  const nowIso = new Date().toISOString();

  const { error } = await supabase.from("message_reads").upsert(
    {
      message_id: messageId,
      user_id: userId,
      read_at: nowIso,
    },
    { onConflict: "message_id,user_id" }
  );

  if (error) throw new ApiError("Validation", error.message);

  void syncMessageRead(messageId, userId, nowIso);
}

/**
 * Get the count of unread messages for a user in a conversation.
 * Unread = messages sent by others that the user hasn't read.
 */
export async function getUnreadMessageCount(
  conversationId: string,
  userId: string
): Promise<number> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  // Count messages in this conversation sent by others
  const { data: messages } = await supabase
    .from("messages")
    .select("id, sender_id, sent_at")
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId);

  if (!messages || messages.length === 0) return 0;

  // Get read receipts for this user
  const messageIds = messages.map((m) => m.id);
  const { data: reads } = await supabase
    .from("message_reads")
    .select("message_id")
    .eq("user_id", userId)
    .in("message_id", messageIds);

  const readMessageIds = new Set((reads ?? []).map((r) => r.message_id));

  return messages.filter((m) => !readMessageIds.has(m.id)).length;
}

/**
 * Update user presence status (online/offline/away).
 */
export async function updateUserPresence(
  userId: string,
  status: "online" | "offline" | "away"
): Promise<void> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    // User may exist only in the local store; presence sync is best-effort.
    return;
  }

  const nowIso = new Date().toISOString();

  const { error } = await supabase.from("user_presence").upsert(
    {
      user_id: userId,
      status,
      last_seen_at: status === "offline" ? nowIso : undefined,
      updated_at: nowIso,
    },
    { onConflict: "user_id" }
  );

  if (error) throw new ApiError("Validation", error.message);

  void syncUserPresence(
    userId,
    status,
    status === "offline" ? nowIso : null,
    nowIso
  );
}

/**
 * Get user presence status.
 */
export async function getUserPresence(userId: string): Promise<UserPresence | null> {
  const { data: presence } = await supabase
    .from("user_presence")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (!presence) return null;
  return toUserPresenceFromDb(presence as DbUserPresence);
}

/**
 * Get all unsynced outgoing messages from the local queue.
 */
export async function getMessageQueue(): Promise<MessageQueueItem[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: queue } = await supabase
    .from("message_queue")
    .select("*")
    .eq("sender_id", user.id)
    .eq("synced", false)
    .order("created_at", { ascending: true });

  if (!queue) return [];
  return queue.map((q) => toMessageQueueFromDb(q as DbMessageQueue));
}

/**
 * Sync queued messages to the server (insert into messages table, mark as synced).
 */
export async function syncMessageQueue(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const queue = await getMessageQueue();
  if (queue.length === 0) return;

  for (const item of queue) {
    // Insert into messages table
    const { error: insertError } = await supabase.from("messages").insert({
      id: item.id,
      conversation_id: item.conversationId,
      sender_id: item.senderId,
      sender_name: (await supabase.from("users").select("name").eq("id", item.senderId).single()).data?.name || "Unknown",
      body: item.body,
      sent_at: item.createdAt,
    });

    if (insertError) {
      console.error("[syncMessageQueue] Failed to insert message:", insertError);
      continue;
    }

    // Mark as synced
    await supabase
      .from("message_queue")
      .update({ synced: true })
      .eq("id", item.id);
  }
}

/**
 * Enqueue an outgoing message for later sync when offline.
 */
export async function enqueueOutgoingMessage(
  conversationId: string,
  senderId: string,
  body: string
): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const nowIso = new Date().toISOString();
  const queueId = makeId("msgq");

  const { error } = await supabase.from("message_queue").insert({
    id: queueId,
    conversation_id: conversationId,
    sender_id: senderId,
    body,
    created_at: nowIso,
    synced: false,
  });

  if (error) throw new ApiError("Validation", error.message);

  void syncMessageQueueItem(
    queueId,
    conversationId,
    senderId,
    body,
    nowIso,
    false
  );
}

/**
 * Subscribe to presence changes for a specific user.
 */
export function subscribeToUserPresence(
  userId: string,
  onChange: (presence: UserPresence) => void
): () => void {
  const channel = supabase
    .channel(`presence:user:${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "user_presence",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new) {
          onChange(toUserPresenceFromDb(payload.new as DbUserPresence));
        }
      }
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        // Initial fetch
        void getUserPresence(userId).then((p) => {
          if (p) onChange(p);
        });
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to counselor-wide notification channel for new message alerts.
 * Lightweight channel that avoids subscribing to 100+ individual conversation channels.
 */
export function subscribeToCounselorNotifications(
  counselorId: string,
  onNewMessage: (conversationId: string, senderName: string, preview: string) => void
): () => void {
  const channel = supabase
    .channel(`counselor:${counselorId}:notifications`)
    .on("broadcast", { event: "new_message_alert" }, ({ payload }) => {
      if (payload && typeof payload === "object") {
        const p = payload as {
          conversationId?: string;
          senderName?: string;
          preview?: string;
        };
        if (p.conversationId) {
          onNewMessage(p.conversationId, p.senderName || "Unknown", p.preview || "");
        }
      }
    })
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

/**
 * Broadcast a read receipt for a message.
 */
export async function broadcastReadReceipt(
  conversationId: string,
  messageId: string,
  userId: string,
  userName: string
): Promise<void> {
  const channel = supabase.channel(`messages:${conversationId}`);
  await channel.subscribe();
  await channel.send({
    type: "broadcast",
    event: "read_receipt",
    payload: { messageId, userId, userName },
  });
}

/**
 * Broadcast presence status on a conversation channel.
 */
export async function broadcastPresence(
  conversationId: string,
  userId: string,
  userName: string,
  status: "online" | "offline" | "away"
): Promise<void> {
  const channel = supabase.channel(`messages:${conversationId}`);
  await channel.subscribe();
  await channel.send({
    type: "broadcast",
    event: "presence",
    payload: { userId, userName, status },
  });
}

/**
 * Broadcast a delivery receipt for a message on a conversation channel.
 */
export async function broadcastDeliveredStatus(
  conversationId: string,
  messageId: string,
  userId: string
): Promise<void> {
  const channel = supabase.channel(`messages:${conversationId}`);
  await channel.subscribe();
  await channel.send({
    type: "broadcast",
    event: "delivered",
    payload: { messageId, userId },
  });
}

/**
 * Broadcast a new message alert to a counselor's notification channel.
 */
export async function broadcastCounselorAlert(
  counselorId: string,
  conversationId: string,
  senderName: string,
  preview: string
): Promise<void> {
  const channel = supabase.channel(`counselor:${counselorId}:notifications`);
  await channel.subscribe();
  await channel.send({
    type: "broadcast",
    event: "new_message_alert",
    payload: { conversationId, senderName, preview },
  });
}

/**
 * Extended realtime subscription that also listens for read_receipt and presence broadcasts.
 */
export function subscribeToRealtimeMessagesExtended(
  conversationId: string,
  onNewMessage: (message: MessageItem) => void,
  onReadReceipt?: (receipt: { messageId: string; userId: string; userName: string }) => void,
  onPresence?: (presence: { userId: string; userName: string; status: string }) => void,
  onTyping?: (typing: TypingPayload) => void,
  onStatusChange?: (status: RealtimeConnectionStatus) => void
): () => void {
  onStatusChange?.("connecting");

  const channel = supabase
    .channel(`messages:${conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        if (payload.new) {
          onNewMessage(toMessageFromDb(payload.new as DbMessage));
        }
      }
    )
    .on("broadcast", { event: "new_message" }, ({ payload }) => {
      if (payload && typeof payload === "object" && "id" in payload) {
        onNewMessage(payload as MessageItem);
      }
    })
    .on("broadcast", { event: "typing" }, ({ payload }) => {
      if (payload && typeof payload === "object" && "userId" in payload) {
        onTyping?.(payload as TypingPayload);
      }
    })
    .on("broadcast", { event: "read_receipt" }, ({ payload }) => {
      if (payload && typeof payload === "object" && "messageId" in payload) {
        onReadReceipt?.(payload as { messageId: string; userId: string; userName: string });
      }
    })
    .on("broadcast", { event: "presence" }, ({ payload }) => {
      if (payload && typeof payload === "object" && "userId" in payload) {
        onPresence?.(payload as { userId: string; userName: string; status: string });
      }
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        onStatusChange?.("connected");
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        onStatusChange?.("disconnected");
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

// ============================================================================
// Supabase profile helpers used during Google sign-in registration
// ============================================================================

export async function findUserByIdOrEmail(
  id?: string,
  email?: string
): Promise<PublicUser | null> {
  if (id) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (data) return toPublicUserFromDb(data as DbUser);
  }
  if (email) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();
    if (data) return toPublicUserFromDb(data as DbUser);
  }
  return null;
}

export interface StudentRegistrationPayload {
  id: string;
  email: string;
  firstname: string;
  lastname: string;
  year: number;
  semester: number;
  batch: string;
  avatarUrl?: string;
}

export async function upsertStudentProfile(
  payload: StudentRegistrationPayload
): Promise<PublicUser> {
  const normalizedEmail = payload.email.trim().toLowerCase();

  let rpcData: unknown;
  let rpcError: { message: string } | null = null;
  try {
    const result = await supabase.rpc("upsert_student_registration", {
      p_id: payload.id,
      p_email: normalizedEmail,
      p_firstname: payload.firstname.trim(),
      p_lastname: payload.lastname.trim(),
      p_year: payload.year,
      p_semester: payload.semester,
      p_batch: payload.batch.trim(),
      p_avatar_url: payload.avatarUrl ?? null,
    });
    rpcData = result.data;
    rpcError = result.error;
  } catch (err) {
    throw new ApiError(
      "Validation",
      err instanceof Error ? err.message : "Failed to save student profile."
    );
  }

  const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
  if (rpcError || !row) {
    throw new ApiError("Validation", rpcError?.message || "Failed to save student profile.");
  }

  const registeredUser = toPublicUserFromDb(row as DbUser);
  void syncUser(registeredUser);

  return registeredUser;
}

// ============================================================================
// Realtime subscriptions / broadcasts
// ============================================================================

export type RealtimeConnectionStatus = "connecting" | "connected" | "disconnected";

export interface TypingPayload {
  userId: string;
  userName: string;
  isTyping: boolean;
}

export function subscribeToRealtimeMessages(
  conversationId: string,
  onNewMessage: (message: MessageItem) => void,
  onStatusChange?: (status: RealtimeConnectionStatus) => void,
  onTyping?: (typing: TypingPayload) => void
): () => void {
  onStatusChange?.("connecting");

  const channel = supabase
    .channel(`messages:${conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        if (payload.new) {
          onNewMessage(toMessageFromDb(payload.new as DbMessage));
        }
      }
    )
    .on("broadcast", { event: "new_message" }, ({ payload }) => {
      if (payload && typeof payload === "object" && "id" in payload) {
        onNewMessage(payload as MessageItem);
      }
    })
    .on("broadcast", { event: "typing" }, ({ payload }) => {
      if (payload && typeof payload === "object" && "userId" in payload) {
        onTyping?.(payload as TypingPayload);
      }
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        onStatusChange?.("connected");
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        onStatusChange?.("disconnected");
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function broadcastTypingStatus(
  conversationId: string,
  userId: string,
  userName: string,
  isTyping: boolean
): Promise<void> {
  const channel = supabase.channel(`messages:${conversationId}`);
  await channel.subscribe();
  await channel.send({
    type: "broadcast",
    event: "typing",
    payload: { userId, userName, isTyping } satisfies TypingPayload,
  });
}

export async function broadcastRealtimeMessage(
  conversationId: string,
  message: MessageItem
): Promise<void> {
  const channel = supabase.channel(`messages:${conversationId}`);
  await channel.subscribe();
  await channel.send({
    type: "broadcast",
    event: "new_message",
    payload: message,
  });
}

export function subscribeToRealtimeConversations(
  onUpdate: () => void
): () => void {
  const channel = supabase
    .channel(`conversations:all:${crypto.randomUUID()}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "conversations",
      },
      () => {
        onUpdate();
      }
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
      },
      () => {
        onUpdate();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToRealtimeNotifications(
  userId: string,
  onNewNotification: (notification: NotificationItem) => void
): () => void {
  const channel = supabase
    .channel(`notifications:user:${userId}:${crypto.randomUUID()}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new) {
          onNewNotification(toNotificationFromDb(payload.new as DbNotification));
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
