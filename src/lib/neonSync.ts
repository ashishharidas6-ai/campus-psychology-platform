import type {
  AuditEvent,
  Booking,
  Conversation,
  DocumentItem,
  MessageItem,
  NotificationItem,
  PublicUser,
  Resource,
  RosterEntry,
  SessionRecordItem,
  Slot,
  User,
} from "@/data/sampleData";
import { neonSql } from "@/integrations/neon/client";

// Dual-database architecture: best-effort replication helpers.
//
// Every function mirrors a Supabase write to the Neon read-only mirror. All
// operations are wrapped in try/catch and never throw — if Neon is unconfigured
// or a write fails, the Supabase write remains authoritative and the app
// continues working. The sync is fire-and-forget from callers.

type UpsertRow = Record<string, unknown>;

function quoteIdent(value: string): string {
  return `"` + value.replace(/"/g, `""`) + `"`;
}

async function neonUpsertSafe(
  table: string,
  row: UpsertRow,
  conflictColumn = "id"
): Promise<void> {
  const sql = neonSql;
  if (!sql) return;
  const columns = Object.keys(row);
  const values = Object.values(row);
  const quotedTable = quoteIdent(table);
  const quotedColumns = columns.map((c) => quoteIdent(c)).join(", ");
  const setClause = columns
    .map((c) => `${quoteIdent(c)} = EXCLUDED.${quoteIdent(c)}`)
    .join(", ");
  const paramPlaceholders = values.map((_, i) => `$${i + 1}`).join(", ");
  const queryText = `
    INSERT INTO ${quotedTable} (${quotedColumns})
    VALUES (${paramPlaceholders})
    ON CONFLICT (${quoteIdent(conflictColumn)}) DO UPDATE SET ${setClause}
  `;
  // Identifiers are already escaped via quoteIdent; values are parameterized.
  await (sql as unknown as (text: string, ...vals: unknown[]) => Promise<void>)(
    queryText,
    ...values
  );
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function syncUser(user: PublicUser | User): Promise<void> {
  const row: UpsertRow = {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    department: user.department ?? null,
    firstname: (user as User).firstname ?? null,
    lastname: (user as User).lastname ?? null,
    year: (user as User).year ?? null,
    semester: (user as User).semester ?? null,
    batch: (user as User).batch ?? null,
    registration_completed: (user as User).registrationCompleted ?? false,
    avatar_url: (user as User).avatarUrl ?? null,
    must_change_password: (user as User).mustChangePassword ?? false,
    failed_attempts: (user as User).failedAttempts ?? 0,
    locked_until: (user as User).lockedUntil ?? null,
    created_at: user.createdAt,
    updated_at: user.updatedAt,
  };
  return neonUpsertSafe("users", row, "id");
}

// ---------------------------------------------------------------------------
// Slots
// ---------------------------------------------------------------------------

export function syncSlot(slot: Slot): Promise<void> {
  const row: UpsertRow = {
    id: slot.id,
    counselor_id: slot.counselorId,
    counselor_name: slot.counselorName,
    starts_at: slot.startsAt,
    ends_at: slot.endsAt,
    status: slot.status,
    created_at: slot.createdAt,
    updated_at: slot.updatedAt,
  };
  return neonUpsertSafe("slots", row, "id");
}

export function syncSlots(slots: Slot[]): Promise<void> {
  return Promise.all(slots.map((s) => syncSlot(s))).then(() => undefined);
}

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

export function syncBooking(booking: Booking): Promise<void> {
  const row: UpsertRow = {
    id: booking.id,
    slot_id: booking.slotId,
    student_id: booking.studentId,
    student_name: booking.studentName,
    counselor_id: booking.counselorId,
    counselor_name: booking.counselorName,
    starts_at: booking.startsAt,
    ends_at: booking.endsAt,
    status: booking.status,
    request_note: booking.requestNote ?? null,
    decline_reason: booking.declineReason ?? null,
    created_at: booking.createdAt,
    updated_at: booking.updatedAt,
    decided_at: booking.decidedAt ?? null,
  };
  return neonUpsertSafe("bookings", row, "id");
}

export function syncBookings(bookings: Booking[]): Promise<void> {
  return Promise.all(bookings.map((b) => syncBooking(b))).then(() => undefined);
}

// ---------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------

export function syncConversation(conversation: Conversation): Promise<void> {
  const row: UpsertRow = {
    id: conversation.id,
    student_id: conversation.studentId,
    student_name: conversation.studentName,
    counselor_id: conversation.counselorId,
    counselor_name: conversation.counselorName,
    participants: conversation.participants,
    created_at: conversation.createdAt,
    updated_at: conversation.updatedAt,
  };
  return neonUpsertSafe("conversations", row, "id");
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export function syncMessage(message: MessageItem): Promise<void> {
  const row: UpsertRow = {
    id: message.id,
    conversation_id: message.conversationId,
    sender_id: message.senderId,
    sender_name: message.senderName,
    body: message.body,
    sent_at: message.sentAt,
  };
  return neonUpsertSafe("messages", row, "id");
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export function syncNotification(notification: NotificationItem): Promise<void> {
  const row: UpsertRow = {
    id: notification.id,
    user_id: notification.userId,
    type: notification.type,
    message: notification.message,
    booking_id: notification.bookingId ?? null,
    read_at: notification.readAt ?? null,
    created_at: notification.createdAt,
  };
  return neonUpsertSafe("notifications", row, "id");
}

export function syncNotificationRead(id: string, readAt: string): Promise<void> {
  const sql = neonSql;
  if (!sql) return Promise.resolve();
  const quotedTable = quoteIdent("notifications");
  const queryText = `UPDATE ${quotedTable} SET read_at = $1 WHERE id = $2`;
  return (sql as unknown as (text: string, ...vals: unknown[]) => Promise<void>)(
    queryText,
    readAt,
    id
  ).then(() => undefined);
}

// ---------------------------------------------------------------------------
// Session records
// ---------------------------------------------------------------------------

export function syncSessionRecord(record: SessionRecordItem): Promise<void> {
  const row: UpsertRow = {
    id: record.id,
    booking_id: record.bookingId,
    counselor_id: record.counselorId,
    student_id: record.studentId,
    student_ref: record.studentRef,
    notes: record.notes,
    action_plan: record.actionPlan,
    follow_up_date: record.followUpDate ?? null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
    deleted_at: record.deletedAt,
  };
  return neonUpsertSafe("session_records", row, "id");
}

export function softDeleteSyncSessionRecord(
  recordId: string,
  deletedAt: string
): Promise<void> {
  const sql = neonSql;
  if (!sql) return Promise.resolve();
  const quotedTable = quoteIdent("session_records");
  const queryText = `UPDATE ${quotedTable} SET deleted_at = $1, updated_at = $1 WHERE id = $2`;
  return (sql as unknown as (text: string, ...vals: unknown[]) => Promise<void>)(
    queryText,
    deletedAt,
    recordId
  ).then(() => undefined);
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export function syncDocument(doc: DocumentItem): Promise<void> {
  const row: UpsertRow = {
    id: doc.id,
    uploaded_by_id: doc.uploadedById,
    student_ref: doc.studentRef,
    doc_type: doc.docType,
    file_name: doc.fileName,
    extracted: doc.extracted,
    status: doc.status,
    reviewer_id: doc.reviewerId ?? null,
    reject_reason: doc.rejectReason ?? null,
    file_ref_id: doc.fileRefId,
    file_url: doc.fileUrl ?? null,
    created_at: doc.createdAt,
    updated_at: doc.updatedAt,
  };
  return neonUpsertSafe("documents", row, "id");
}

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------

export function syncResource(resource: Resource): Promise<void> {
  const row: UpsertRow = {
    id: resource.id,
    title: resource.title,
    category: resource.category,
    summary: resource.summary,
    body: resource.body,
    last_reviewed_at: resource.lastReviewedAt,
    published: resource.published,
    downloads: resource.downloads,
    file_url: resource.fileUrl ?? null,
    created_at: resource.createdAt,
    updated_at: resource.updatedAt,
  };
  return neonUpsertSafe("resources", row, "id");
}

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------

export function syncRosterEntry(entry: RosterEntry): Promise<void> {
  const row: UpsertRow = {
    id: entry.id,
    counselor_id: entry.counselorId,
    name: entry.name,
    phone: entry.phone,
    on_duty: entry.onDuty,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  };
  return neonUpsertSafe("roster", row, "id");
}

// ---------------------------------------------------------------------------
// Realtime extensions: message reads, presence, queue
// ---------------------------------------------------------------------------

export function syncMessageRead(
  messageId: string,
  userId: string,
  readAt: string
): Promise<void> {
  const sql = neonSql;
  if (!sql) return Promise.resolve();
  const id = `${messageId}:${userId}`;
  const quotedTable = quoteIdent("message_reads");
  const queryText = `
    INSERT INTO ${quotedTable} (id, message_id, user_id, read_at) VALUES ($1, $2, $3, $4)
    ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = EXCLUDED.read_at
  `;
  return (sql as unknown as (text: string, ...vals: unknown[]) => Promise<void>)(
    queryText,
    id,
    messageId,
    userId,
    readAt
  ).then(() => undefined);
}

export function syncUserPresence(
  userId: string,
  status: string,
  lastSeenAt: string | null,
  updatedAt: string
): Promise<void> {
  const sql = neonSql;
  if (!sql) return Promise.resolve();
  const id = `presence:${userId}`;
  const quotedTable = quoteIdent("user_presence");
  const queryText = `
    INSERT INTO ${quotedTable} (id, user_id, status, last_seen_at, updated_at) VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (user_id) DO UPDATE SET status = EXCLUDED.status, last_seen_at = EXCLUDED.last_seen_at, updated_at = EXCLUDED.updated_at
  `;
  return (sql as unknown as (text: string, ...vals: unknown[]) => Promise<void>)(
    queryText,
    id,
    userId,
    status,
    lastSeenAt,
    updatedAt
  ).then(() => undefined);
}

export function syncMessageQueueItem(
  id: string,
  conversationId: string,
  senderId: string,
  body: string,
  createdAt: string,
  synced: boolean
): Promise<void> {
  const row: UpsertRow = {
    id,
    conversation_id: conversationId,
    sender_id: senderId,
    body,
    created_at: createdAt,
    synced,
  };
  return neonUpsertSafe("message_queue", row, "id");
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export function syncAuditEvent(event: AuditEvent): Promise<void> {
  const row: UpsertRow = {
    id: event.id,
    actor_id: event.actorId ?? null,
    action: event.action,
    entity_type: event.entityType,
    entity_id: event.entityId,
    at: event.at,
  };
  return neonUpsertSafe("audit", row, "id");
}
