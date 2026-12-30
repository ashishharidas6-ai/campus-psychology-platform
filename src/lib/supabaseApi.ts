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
  UserRole,
} from "@/data/sampleData";
import { supabase } from "@/integrations/supabase/client";
import { generateSalt, hashPassword } from "@/lib/crypto";
import { ApiError } from "@/lib/api";
import { formatISTDateTime } from "@/lib/time";
import {
  syncSlot,
  syncSlots,
  syncBooking,
  syncBookings,
  syncConversation,
  syncMessage,
  syncNotification,
  syncNotificationRead,
  syncSessionRecord,
  softDeleteSyncSessionRecord,
  syncDocument,
  syncResource,
  syncRosterEntry,
  syncUser,
  syncAuditEvent,
  syncMessageRead,
  syncUserPresence,
  syncMessageQueueItem,
} from "@/lib/neonSync";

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

type DbSlot = {
  id: string;
  counselor_id: string;
  counselor_name: string;
  starts_at: string;
  ends_at: string;
  status: "open" | "booked" | "closed";
  created_at: string;
  updated_at: string;
};

type DbBooking = {
  id: string;
  slot_id: string;
  student_id: string;
  student_name: string;
  counselor_id: string;
  counselor_name: string;
  starts_at: string;
  ends_at: string;
  status: "requested" | "approved" | "declined" | "cancelled" | "completed";
  request_note?: string | null;
  decline_reason?: string | null;
  created_at: string;
  updated_at: string;
  decided_at?: string | null;
};

type DbConversation = {
  id: string;
  student_id: string;
  student_name: string;
  counselor_id: string;
  counselor_name: string;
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

type DbSessionRecord = {
  id: string;
  booking_id: string;
  counselor_id: string;
  student_id: string;
  student_ref: string;
  notes: string;
  action_plan: string;
  follow_up_date?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type DbDocument = {
  id: string;
  uploaded_by_id: string;
  student_ref: string;
  doc_type: string;
  file_name: string;
  extracted: Record<string, unknown>;
  status: "uploaded" | "verified" | "rejected";
  reviewer_id?: string | null;
  reject_reason?: string | null;
  file_ref_id: string;
  file_url?: string | null;
  created_at: string;
  updated_at: string;
};

type DbResource = {
  id: string;
  title: string;
  category: string;
  summary: string;
  body: string;
  last_reviewed_at: string;
  published: boolean;
  downloads: number;
  file_url?: string | null;
  created_at: string;
  updated_at: string;
};

type DbRosterEntry = {
  id: string;
  counselor_id: string;
  name: string;
  phone: string;
  on_duty: boolean;
  created_at: string;
  updated_at: string;
};

type DbAuditEvent = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  at: string;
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

function toUserFromDb(row: DbUser): User {
  return {
    ...toPublicUserFromDb(row),
    passwordHash: row.password_hash,
    salt: row.salt,
  };
}

function toSlotFromDb(row: DbSlot): Slot {
  return {
    id: row.id,
    counselorId: row.counselor_id,
    counselorName: row.counselor_name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toBookingFromDb(row: DbBooking): Booking {
  return {
    id: row.id,
    slotId: row.slot_id,
    studentId: row.student_id,
    studentName: row.student_name,
    counselorId: row.counselor_id,
    counselorName: row.counselor_name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    requestNote: row.request_note ?? undefined,
    declineReason: row.decline_reason ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    decidedAt: row.decided_at ?? undefined,
  };
}

function toConversationFromDb(row: DbConversation): Conversation {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    counselorId: row.counselor_id,
    counselorName: row.counselor_name,
    participants: [
      { userId: row.student_id, lastReadAt: null },
      { userId: row.counselor_id, lastReadAt: null },
    ],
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

function toSessionRecordFromDb(row: DbSessionRecord): SessionRecordItem {
  return {
    id: row.id,
    bookingId: row.booking_id,
    counselorId: row.counselor_id,
    studentId: row.student_id,
    studentRef: row.student_ref,
    notes: row.notes,
    actionPlan: row.action_plan,
    followUpDate: row.follow_up_date ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toDocumentFromDb(row: DbDocument): DocumentItem {
  return {
    id: row.id,
    uploadedById: row.uploaded_by_id,
    studentRef: row.student_ref,
    docType: row.doc_type,
    fileName: row.file_name,
    extracted: row.extracted as DocumentItem["extracted"],
    status: row.status,
    reviewerId: row.reviewer_id ?? undefined,
    rejectReason: row.reject_reason ?? undefined,
    fileRefId: row.file_ref_id,
    fileUrl: row.file_url ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toResourceFromDb(row: DbResource): Resource {
  return {
    id: row.id,
    title: row.title,
    category: row.category as Resource["category"],
    summary: row.summary,
    body: row.body,
    lastReviewedAt: row.last_reviewed_at,
    published: row.published,
    downloads: row.downloads,
    fileUrl: row.file_url ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRosterEntryFromDb(row: DbRosterEntry): RosterEntry {
  return {
    id: row.id,
    counselorId: row.counselor_id,
    name: row.name,
    phone: row.phone,
    onDuty: row.on_duty,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAuditEventFromDb(row: DbAuditEvent): AuditEvent {
  return {
    id: row.id,
    actorId: row.actor_id ?? "",
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    at: row.at,
  };
}

// ============================================================================
// HELPERS
// ============================================================================

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function requireRole(users: User[], userId: string, roles: UserRole[]): User {
  const user = users.find((u) => u.id === userId);
  if (!user) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }
  if (!roles.includes(user.role)) {
    throw new ApiError("NotAuthorized", "You are not authorized to perform this action.");
  }
  return user;
}

function requireUser(users: User[], userId: string): User {
  const user = users.find((u) => u.id === userId);
  if (!user) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }
  return user;
}

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

// ============================================================================
// STAGE 1: SLOTS, BOOKINGS, CONTENTION & NOTIFICATIONS
// ============================================================================

export interface SlotInput {
  dateKey: string;
  startTime: string;
  endTime: string;
}

export async function openSlots(counselorId: string, slotInputs: SlotInput[]): Promise<Slot[]> {
  const { data: users, error: usersError } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (usersError || !users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can open slots.");
  }

  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const opened: Slot[] = [];

  for (const input of slotInputs) {
    const startsAt = new Date(`${input.dateKey}T${input.startTime}:00+05:30`).toISOString();
    const endsAt = new Date(`${input.dateKey}T${input.endTime}:00+05:30`).toISOString();

    if (new Date(startsAt).getTime() <= nowMs) {
      throw new ApiError("Validation", "Cannot open a slot in the past.");
    }

    const { data: existing } = await supabase
      .from("slots")
      .select("*")
      .eq("counselor_id", counselorId)
      .eq("starts_at", startsAt)
      .maybeSingle();

    if (existing) {
      const existingSlot = toSlotFromDb(existing as DbSlot);
      if (existingSlot.status === "booked") {
        throw new ApiError("Conflict", "Cannot modify a slot that is already booked.");
      }
      await supabase
        .from("slots")
        .update({ status: "open", updated_at: nowIso })
        .eq("id", existingSlot.id);
      opened.push({ ...existingSlot, status: "open", updatedAt: nowIso });
    } else {
      const created: DbSlot = {
        id: makeId("slot"),
        counselor_id: counselorId,
        counselor_name: counselor.name,
        starts_at: startsAt,
        ends_at: endsAt,
        status: "open",
        created_at: nowIso,
        updated_at: nowIso,
      };
      const { data: inserted, error: insertError } = await supabase
        .from("slots")
        .insert(created)
        .select()
        .single();
      if (insertError) throw new ApiError("Validation", insertError.message);
      opened.push(toSlotFromDb(inserted as DbSlot));
    }
  }

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: "slots_opened",
    entity_type: "slot",
    entity_id: opened.map((s) => s.id).join(","),
    at: nowIso,
  });

  void syncSlots(opened);
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: "slots_opened",
    entityType: "slot",
    entityId: opened.map((s) => s.id).join(","),
    at: nowIso,
  });

  return opened;
}

export async function closeSlot(counselorId: string, slotId: string): Promise<Slot> {
  const { data: slotRow, error: slotError } = await supabase
    .from("slots")
    .select("*")
    .eq("id", slotId)
    .single();

  if (slotError || !slotRow) {
    throw new ApiError("NotFound", "Slot not found.");
  }

  const slot = toSlotFromDb(slotRow as DbSlot);
  if (slot.counselorId !== counselorId) {
    throw new ApiError("NotAuthorized", "You can only manage your own slots.");
  }
  if (slot.status === "booked") {
    throw new ApiError("Conflict", "Cannot close a booked slot.");
  }

  const nowIso = new Date().toISOString();

  await supabase
    .from("slots")
    .update({ status: "closed", updated_at: nowIso })
    .eq("id", slotId);

  void syncSlot({ ...slot, status: "closed", updatedAt: nowIso });

  // Decline any pending requests on this slot
  const { data: pendingBookings } = await supabase
    .from("bookings")
    .select("*")
    .eq("slot_id", slotId)
    .eq("status", "requested");

  if (pendingBookings) {
    for (const b of pendingBookings) {
      const booking = toBookingFromDb(b as DbBooking);
      await supabase
        .from("bookings")
        .update({
          status: "declined",
          decline_reason: "slot_closed",
          decided_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", booking.id);

      await supabase.from("notifications").insert({
        id: makeId("notif"),
        user_id: booking.studentId,
        type: "booking_declined",
        message: `Slot with ${slot.counselorName} was closed by the counselor.`,
        booking_id: booking.id,
        read_at: null,
        created_at: nowIso,
      });

      void syncBooking({
        ...booking,
        status: "declined" as const,
        declineReason: "slot_closed",
        decidedAt: nowIso,
        updatedAt: nowIso,
      });
      void syncNotification({
        id: makeId("notif"),
        userId: booking.studentId,
        type: "booking_declined",
        message: `Slot with ${slot.counselorName} was closed by the counselor.`,
        bookingId: booking.id,
        readAt: null,
        createdAt: nowIso,
      });
    }
  }

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: "slot_closed",
    entity_type: "slot",
    entity_id: slotId,
    at: nowIso,
  });

  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: "slot_closed",
    entityType: "slot",
    entityId: slotId,
    at: nowIso,
  });

  return { ...slot, status: "closed", updatedAt: nowIso };
}

export async function listCounselorSlots(counselorId: string, dayOffset: number): Promise<Slot[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users as DbUser);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can list slots.");
  }

  // Compute target day key in IST
  const istOffset = 5.5 * 60 * 60 * 1000;
  const now = new Date();
  const target = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000 + istOffset);
  const targetDayKey = target.toISOString().slice(0, 10);

  const { data: slots } = await supabase
    .from("slots")
    .select("*")
    .eq("counselor_id", counselorId)
    .gte("starts_at", `${targetDayKey}T00:00:00+05:30`)
    .lt("starts_at", `${targetDayKey}T23:59:59+05:30`)
    .order("starts_at", { ascending: true });

  if (!slots) return [];
  return slots.map((s) => toSlotFromDb(s as DbSlot));
}

export async function listOpenSlots(dayOffset: number): Promise<Slot[]> {
  const istOffset = 5.5 * 60 * 60 * 1000;
  const now = new Date();
  const target = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000 + istOffset);
  const targetDayKey = target.toISOString().slice(0, 10);
  const nowMs = Date.now();

  const { data: slots } = await supabase
    .from("slots")
    .select("*")
    .neq("status", "closed")
    .gte("starts_at", `${targetDayKey}T00:00:00+05:30`)
    .lt("starts_at", `${targetDayKey}T23:59:59+05:30`)
    .order("starts_at", { ascending: true });

  if (!slots) return [];
  return slots
    .map((s) => toSlotFromDb(s as DbSlot))
    .filter((s) => new Date(s.startsAt).getTime() > nowMs);
}

export async function requestBooking(
  studentId: string,
  slotId: string,
  note?: string
): Promise<Booking> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", studentId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const student = toUserFromDb(users as DbUser);
  if (student.role !== "student") {
    throw new ApiError("NotAuthorized", "Only students can request bookings.");
  }

  const { data: slotRow } = await supabase
    .from("slots")
    .select("*")
    .eq("id", slotId)
    .single();

  if (!slotRow) {
    throw new ApiError("NotFound", "Slot not found.");
  }

  const slot = toSlotFromDb(slotRow as DbSlot);
  const nowIso = new Date().toISOString();

  if (new Date(slot.startsAt).getTime() <= Date.now()) {
    throw new ApiError("Validation", "Cannot request a slot in the past.");
  }
  if (slot.status !== "open") {
    throw new ApiError("Conflict", "This slot is no longer open for requests.");
  }

  const { data: existingBookings } = await supabase
    .from("bookings")
    .select("*")
    .eq("slot_id", slotId)
    .eq("student_id", studentId)
    .in("status", ["requested", "approved"]);

  if (existingBookings && existingBookings.length > 0) {
    throw new ApiError("Conflict", "You already have an active request for this slot.");
  }

  const booking: DbBooking = {
    id: makeId("booking"),
    slot_id: slot.id,
    student_id: student.id,
    student_name: student.name,
    counselor_id: slot.counselorId,
    counselor_name: slot.counselorName,
    starts_at: slot.startsAt,
    ends_at: slot.endsAt,
    status: "requested",
    request_note: note?.trim() ?? null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const { data: inserted, error: insertError } = await supabase
    .from("bookings")
    .insert(booking)
    .select()
    .single();
  if (insertError) throw new ApiError("Validation", insertError.message);

  const createdBooking = toBookingFromDb(inserted as DbBooking);

  await supabase.from("notifications").insert({
    id: makeId("notif"),
    user_id: slot.counselorId,
    type: "booking_requested",
    message: `${student.name} requested a consultation slot.`,
    booking_id: createdBooking.id,
    read_at: null,
    created_at: nowIso,
  });

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: studentId,
    action: "booking_requested",
    entity_type: "booking",
    entity_id: createdBooking.id,
    at: nowIso,
  });

  void syncBooking(createdBooking);
  void syncNotification({
    id: makeId("notif"),
    userId: slot.counselorId,
    type: "booking_requested",
    message: `${student.name} requested a consultation slot.`,
    bookingId: createdBooking.id,
    readAt: null,
    createdAt: nowIso,
  });
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: studentId,
    action: "booking_requested",
    entityType: "booking",
    entityId: createdBooking.id,
    at: nowIso,
  });

  return createdBooking;
}

export async function approveBooking(counselorId: string, bookingId: string): Promise<Booking> {
  const { data: bookingRow } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();

  if (!bookingRow) {
    throw new ApiError("NotFound", "Booking request not found.");
  }

  const booking = toBookingFromDb(bookingRow as DbBooking);
  if (booking.counselorId !== counselorId) {
    throw new ApiError("NotAuthorized", "You can only approve requests for your own slots.");
  }

  const { data: slotRow } = await supabase
    .from("slots")
    .select("*")
    .eq("id", booking.slotId)
    .single();

  if (!slotRow) {
    throw new ApiError("NotFound", "Associated slot not found.");
  }

  const slot = toSlotFromDb(slotRow as DbSlot);
  if (slot.status !== "open") {
    throw new ApiError("Conflict", "This slot is already booked or closed.");
  }
  if (booking.status !== "requested") {
    throw new ApiError("Conflict", "Only pending requests can be approved.");
  }

  const nowIso = new Date().toISOString();

  // Update slot to booked
  await supabase
    .from("slots")
    .update({ status: "booked", updated_at: nowIso })
    .eq("id", slot.id);

  void syncSlot({ ...slot, status: "booked", updatedAt: nowIso });

  // Approve booking
  await supabase
    .from("bookings")
    .update({ status: "approved", decided_at: nowIso, updated_at: nowIso })
    .eq("id", booking.id);

  const approvedBooking = { ...booking, status: "approved" as const, decidedAt: nowIso, updatedAt: nowIso };
  void syncBooking(approvedBooking);

  // Notify student
  await supabase.from("notifications").insert({
    id: makeId("notif"),
    user_id: booking.studentId,
    type: "booking_approved",
    message: `Your slot with ${counselorId} has been approved and booked.`,
    booking_id: booking.id,
    read_at: null,
    created_at: nowIso,
  });

  void syncNotification({
    id: makeId("notif"),
    userId: booking.studentId,
    type: "booking_approved",
    message: `Your slot with ${counselorId} has been approved and booked.`,
    bookingId: booking.id,
    readAt: null,
    createdAt: nowIso,
  });

  // Decline competing requests
  const { data: competing } = await supabase
    .from("bookings")
    .select("*")
    .eq("slot_id", slot.id)
    .eq("status", "requested")
    .neq("id", booking.id);

  let declinedCount = 0;
  if (competing) {
    for (const other of competing) {
      const otherBooking = toBookingFromDb(other as DbBooking);
      await supabase
        .from("bookings")
        .update({
          status: "declined",
          decline_reason: "slot_taken",
          decided_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", otherBooking.id);

      await supabase.from("notifications").insert({
        id: makeId("notif"),
        user_id: otherBooking.studentId,
        type: "booking_declined",
        message: `The slot with ${slot.counselorName} was assigned to another student (slot taken).`,
        booking_id: otherBooking.id,
        read_at: null,
        created_at: nowIso,
      });

      void syncBooking({
        ...otherBooking,
        status: "declined" as const,
        declineReason: "slot_taken",
        decidedAt: nowIso,
        updatedAt: nowIso,
      });
      void syncNotification({
        id: makeId("notif"),
        userId: otherBooking.studentId,
        type: "booking_declined",
        message: `The slot with ${slot.counselorName} was assigned to another student (slot taken).`,
        bookingId: otherBooking.id,
        readAt: null,
        createdAt: nowIso,
      });
      declinedCount++;
    }
  }

  // Notify counselor
  await supabase.from("notifications").insert({
    id: makeId("notif"),
    user_id: counselorId,
    type: "booking_approved",
    message:
      declinedCount > 0
        ? `Booked slot for ${booking.studentName}; ${declinedCount} competing request(s) declined.`
        : `Booked slot for ${booking.studentName}.`,
    booking_id: booking.id,
    read_at: null,
    created_at: nowIso,
  });

  void syncNotification({
    id: makeId("notif"),
    userId: counselorId,
    type: "booking_approved",
    message:
      declinedCount > 0
        ? `Booked slot for ${booking.studentName}; ${declinedCount} competing request(s) declined.`
        : `Booked slot for ${booking.studentName}.`,
    bookingId: booking.id,
    readAt: null,
    createdAt: nowIso,
  });

  // Create conversation if it doesn't exist
  const { data: existingConv } = await supabase
    .from("conversations")
    .select("*")
    .eq("student_id", booking.studentId)
    .eq("counselor_id", counselorId)
    .maybeSingle();

  if (!existingConv) {
    await supabase.from("conversations").insert({
      id: makeId("conv"),
      student_id: booking.studentId,
      student_name: booking.studentName,
      counselor_id: counselorId,
      counselor_name: slot.counselorName,
      created_at: nowIso,
      updated_at: nowIso,
    });

    void syncConversation({
      id: makeId("conv"),
      studentId: booking.studentId,
      studentName: booking.studentName,
      counselorId,
      counselorName: slot.counselorName,
      participants: [
        { userId: booking.studentId, lastReadAt: null },
        { userId: counselorId, lastReadAt: nowIso },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: "booking_approved",
    entity_type: "booking",
    entity_id: booking.id,
    at: nowIso,
  });

  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: "booking_approved",
    entityType: "booking",
    entityId: booking.id,
    at: nowIso,
  });

  return approvedBooking;
}

export async function declineBooking(
  counselorId: string,
  bookingId: string,
  reason = "declined_by_counselor"
): Promise<Booking> {
  const { data: bookingRow } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();

  if (!bookingRow) {
    throw new ApiError("NotFound", "Booking request not found.");
  }

  const booking = toBookingFromDb(bookingRow as DbBooking);
  if (booking.counselorId !== counselorId) {
    throw new ApiError("NotAuthorized", "You can only decline requests for your own slots.");
  }
  if (booking.status !== "requested") {
    throw new ApiError("Conflict", "Only pending requests can be declined.");
  }

  const nowIso = new Date().toISOString();

  await supabase
    .from("bookings")
    .update({ status: "declined", decline_reason: reason, decided_at: nowIso, updated_at: nowIso })
    .eq("id", booking.id);

  await supabase.from("notifications").insert({
    id: makeId("notif"),
    user_id: booking.studentId,
    type: "booking_declined",
    message: `Your slot request with ${booking.counselorName} was declined.`,
    booking_id: booking.id,
    read_at: null,
    created_at: nowIso,
  });

  const declinedBooking = {
    ...booking,
    status: "declined" as const,
    declineReason: reason,
    decidedAt: nowIso,
    updatedAt: nowIso,
  };
  void syncBooking(declinedBooking);
  void syncNotification({
    id: makeId("notif"),
    userId: booking.studentId,
    type: "booking_declined",
    message: `Your slot request with ${booking.counselorName} was declined.`,
    bookingId: booking.id,
    readAt: null,
    createdAt: nowIso,
  });

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: "booking_declined",
    entity_type: "booking",
    entity_id: booking.id,
    at: nowIso,
  });

  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: "booking_declined",
    entityType: "booking",
    entityId: booking.id,
    at: nowIso,
  });

  return declinedBooking;
}

export async function cancelBooking(actorId: string, bookingId: string): Promise<Booking> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", actorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const actor = toUserFromDb(users as DbUser);
  if (actor.role !== "student" && actor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "You are not authorized to cancel this booking.");
  }

  const { data: bookingRow } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();

  if (!bookingRow) {
    throw new ApiError("NotFound", "Booking not found.");
  }

  const booking = toBookingFromDb(bookingRow as DbBooking);
  const isStudentOwner = actor.role === "student" && booking.studentId === actorId;
  const isCounselorOwner = actor.role === "counselor" && booking.counselorId === actorId;
  if (!isStudentOwner && !isCounselorOwner) {
    throw new ApiError("NotAuthorized", "You are not authorized to cancel this booking.");
  }

  if (booking.status !== "approved" && booking.status !== "requested") {
    throw new ApiError("Conflict", "Only active or requested bookings can be cancelled.");
  }

  const nowMs = Date.now();
  if (isStudentOwner && booking.status === "approved") {
    const startMs = new Date(booking.startsAt).getTime();
    if (startMs - nowMs < TWO_HOURS_MS) {
      throw new ApiError(
        "Validation",
        "Students must cancel at least 2 hours before the appointment start time."
      );
    }
  }

  const nowIso = new Date().toISOString();
  const wasApproved = booking.status === "approved";

  await supabase
    .from("bookings")
    .update({ status: "cancelled", updated_at: nowIso })
    .eq("id", booking.id);

  if (wasApproved) {
    const { data: slotRow } = await supabase
      .from("slots")
      .select("*")
      .eq("id", booking.slotId)
      .single();
    if (slotRow) {
      const slot = toSlotFromDb(slotRow as DbSlot);
      if (slot.status === "booked") {
        await supabase
          .from("slots")
          .update({ status: "open", updated_at: nowIso })
          .eq("id", slot.id);
      }
    }
  }

  const recipientId = isStudentOwner ? booking.counselorId : booking.studentId;
  await supabase.from("notifications").insert({
    id: crypto.randomUUID(),
    user_id: recipientId,
    type: "booking_cancelled",
    message: `${actor.name} cancelled the appointment scheduled for ${formatISTDateTime(booking.startsAt)}.`,
    booking_id: booking.id,
    read_at: null,
    created_at: nowIso,
  });

  const cancelledBooking = { ...booking, status: "cancelled" as const, updatedAt: nowIso };
  void syncBooking(cancelledBooking);
  void syncNotification({
    id: crypto.randomUUID(),
    userId: recipientId,
    type: "booking_cancelled",
    message: `${actor.name} cancelled the appointment scheduled for ${formatISTDateTime(booking.startsAt)}.`,
    bookingId: booking.id,
    readAt: null,
    createdAt: nowIso,
  });

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: actorId,
    action: "booking_cancelled",
    entity_type: "booking",
    entity_id: booking.id,
    at: nowIso,
  });

  void syncAuditEvent({
    id: makeId("audit"),
    actorId: actorId,
    action: "booking_cancelled",
    entityType: "booking",
    entityId: booking.id,
    at: nowIso,
  });

  return cancelledBooking;
}

export async function listBookingsFor(userId: string): Promise<Booking[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const user = toUserFromDb(users as DbUser);
  const nowMs = Date.now();

  const { data: bookings } = await supabase
    .from("bookings")
    .select("*")
    .order("created_at", { ascending: false });

  if (!bookings) return [];

  // Expire past requested bookings
  const hasExpired = bookings.some(
    (b) => b.status === "requested" && new Date(b.starts_at).getTime() <= nowMs
  );

  let result = bookings.map((b) => toBookingFromDb(b as DbBooking));

  if (hasExpired) {
    const nowIso = new Date().toISOString();
    for (const b of result) {
      if (b.status === "requested" && new Date(b.startsAt).getTime() <= nowMs) {
        await supabase
          .from("bookings")
          .update({ status: "declined", decline_reason: "expired", decided_at: nowIso, updated_at: nowIso })
          .eq("id", b.id);
        await supabase.from("notifications").insert({
          id: makeId("notif"),
          user_id: b.studentId,
          type: "booking_declined",
          message: `Your request with ${b.counselorName} expired because the slot start time passed.`,
          booking_id: b.id,
          read_at: null,
          created_at: nowIso,
        });

        void syncBooking({
          ...b,
          status: "declined" as const,
          declineReason: "expired",
          decidedAt: nowIso,
          updatedAt: nowIso,
        });
        void syncNotification({
          id: makeId("notif"),
          userId: b.studentId,
          type: "booking_declined",
          message: `Your request with ${b.counselorName} expired because the slot start time passed.`,
          bookingId: b.id,
          readAt: null,
          createdAt: nowIso,
        });

        b.status = "declined";
        b.declineReason = "expired";
        b.decidedAt = nowIso;
        b.updatedAt = nowIso;
      }
    }
  }

  if (user.role === "student") {
    return result.filter((b) => b.studentId === userId);
  }
  if (user.role === "counselor") {
    return result.filter((b) => b.counselorId === userId).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  return result;
}

export interface PendingSlotGroup {
  slot: Slot;
  requests: Booking[];
}

export async function listPendingBySlot(counselorId: string): Promise<PendingSlotGroup[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users as DbUser);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can list pending bookings.");
  }

  const nowMs = Date.now();

  const { data: bookings } = await supabase
    .from("bookings")
    .select("*")
    .eq("counselor_id", counselorId)
    .eq("status", "requested");

  if (!bookings) return [];

  // Expire past requested bookings
  const hasExpired = bookings.some(
    (b) => new Date(b.starts_at).getTime() <= nowMs
  );

  let result = bookings.map((b) => toBookingFromDb(b as DbBooking));

  if (hasExpired) {
    const nowIso = new Date().toISOString();
    for (const b of result) {
      if (b.status === "requested" && new Date(b.startsAt).getTime() <= nowMs) {
        await supabase
          .from("bookings")
          .update({ status: "declined", decline_reason: "expired", decided_at: nowIso, updated_at: nowIso })
          .eq("id", b.id);
        b.status = "declined";
        b.declineReason = "expired";
        b.decidedAt = nowIso;
        b.updatedAt = nowIso;
      }
    }
    result = result.filter((b) => b.status === "requested");
  }

  const bySlot = new Map<string, Booking[]>();
  for (const req of result) {
    const list = bySlot.get(req.slotId) ?? [];
    list.push(req);
    bySlot.set(req.slotId, list);
  }

  const groups: PendingSlotGroup[] = [];
  for (const [slotId, requests] of bySlot.entries()) {
    const { data: slotRow } = await supabase
      .from("slots")
      .select("*")
      .eq("id", slotId)
      .single();
    if (slotRow) {
      groups.push({ slot: toSlotFromDb(slotRow as DbSlot), requests });
    }
  }

  return groups.sort((a, b) => a.slot.startsAt.localeCompare(b.slot.startsAt));
}

export async function listNotifications(userId: string): Promise<NotificationItem[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!notifications) return [];
  return notifications.map((n) => toNotificationFromDb(n as DbNotification));
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const { data: notif } = await supabase
    .from("notifications")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .single();

  if (notif && !notif.read_at) {
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id);
  }
}

// ============================================================================
// STAGE 2: MESSAGING & SESSION RECORDS
// ============================================================================

export interface ConversationView extends Conversation {
  unreadCount: number;
  canSend: boolean;
  blockReason?: string;
}

export async function listConversations(userId: string): Promise<ConversationView[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const user = toUserFromDb(users as DbUser);
  if (user.role !== "student" && user.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only students and counselors can list conversations.");
  }

  const { data: conversations } = await supabase
    .from("conversations")
    .select("*")
    .or(`student_id.eq.${userId},counselor_id.eq.${userId}`);

  if (!conversations) return [];

  const { data: messages } = await supabase.from("messages").select("*");
  const { data: bookings } = await supabase.from("bookings").select("*");

  const allMessages = messages ? messages.map((m) => toMessageFromDb(m as DbMessage)) : [];
  const allBookings = bookings ? bookings.map((b) => toBookingFromDb(b as DbBooking)) : [];

  return conversations.map((conv) => {
    const conversation = toConversationFromDb(conv as DbConversation);
    const lastReadMs = 0; // participants not stored in DB schema, default to 0

    const unreadCount = allMessages.filter(
      (m) =>
        m.conversationId === conversation.id &&
        m.senderId !== userId &&
        new Date(m.sentAt).getTime() > lastReadMs
    ).length;

    const pairBookings = allBookings.filter(
      (b) => b.studentId === conversation.studentId && b.counselorId === conversation.counselorId
    );
    const hasActiveOrCompleted = pairBookings.some(
      (b) => b.status === "approved" || b.status === "completed"
    );

    return {
      ...conversation,
      unreadCount,
      canSend: hasActiveOrCompleted,
      blockReason: hasActiveOrCompleted
        ? undefined
        : "Messaging is disabled because the associated booking was cancelled.",
    };
  });
}

export async function getMessages(userId: string, conversationId: string): Promise<MessageItem[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const { data: conv } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .single();

  if (!conv) {
    throw new ApiError("NotFound", "Conversation not found.");
  }

  const conversation = toConversationFromDb(conv as DbConversation);
  if (conversation.studentId !== userId && conversation.counselorId !== userId) {
    throw new ApiError("NotAuthorized", "You are not a participant in this conversation.");
  }

  const { data: messages } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("sent_at", { ascending: true });

  if (!messages) return [];
  return messages.map((m) => toMessageFromDb(m as DbMessage));
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  body: string
): Promise<MessageItem> {
  const trimmed = body.trim();
  if (!trimmed) {
    throw new ApiError("Validation", "Message cannot be empty.");
  }

  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const user = toUserFromDb(users as DbUser);
  if (user.role !== "student" && user.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only students and counselors can send messages.");
  }

  const { data: conv } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .single();

  if (!conv) {
    throw new ApiError("NotFound", "Conversation not found.");
  }

  const conversation = toConversationFromDb(conv as DbConversation);
  if (conversation.studentId !== userId && conversation.counselorId !== userId) {
    throw new ApiError("NotAuthorized", "You are not a participant in this conversation.");
  }

  const { data: bookings } = await supabase
    .from("bookings")
    .select("*")
    .eq("student_id", conversation.studentId)
    .eq("counselor_id", conversation.counselorId);

  const hasActiveOrCompleted = bookings?.some(
    (b) => (b.status === "approved" || b.status === "completed")
  );

  if (!hasActiveOrCompleted) {
    throw new ApiError(
      "Conflict",
      "Cannot send messages because the associated booking was cancelled."
    );
  }

  const nowIso = new Date().toISOString();

  const { data: inserted, error: insertError } = await supabase
    .from("messages")
    .insert({
      id: makeId("msg"),
      conversation_id: conversationId,
      sender_id: user.id,
      sender_name: user.name,
      body: trimmed,
      sent_at: nowIso,
    })
    .select()
    .single();

  if (insertError) throw new ApiError("Validation", insertError.message);

  // Notify the other participant of the new message
  const recipientId =
    conversation.studentId === userId
      ? conversation.counselorId
      : conversation.studentId;
  await supabase.from("notifications").insert({
    id: makeId("notif"),
    user_id: recipientId,
    type: "booking_requested",
    message: `New message from ${user.name}`,
    booking_id: null,
    read_at: null,
    created_at: nowIso,
  });

  const sentMessage = toMessageFromDb(inserted as DbMessage);
  void syncMessage(sentMessage);
  void syncConversation({
    ...conversation,
    updatedAt: nowIso,
  });
  void syncNotification({
    id: makeId("notif"),
    userId: recipientId,
    type: "booking_requested",
    message: `New message from ${user.name}`,
    bookingId: null,
    readAt: null,
    createdAt: nowIso,
  });

  return sentMessage;
}

export async function markRead(userId: string, conversationId: string): Promise<void> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const { data: conv } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .single();

  if (!conv) {
    throw new ApiError("NotFound", "Conversation not found.");
  }

  const conversation = toConversationFromDb(conv as DbConversation);
  if (conversation.studentId !== userId && conversation.counselorId !== userId) {
    throw new ApiError("NotAuthorized", "You are not a participant in this conversation.");
  }

  const readAt = new Date().toISOString();
  await supabase.from("conversations").update({ updated_at: readAt }).eq("id", conversationId);

  void syncConversation({ ...conversation, updatedAt: readAt });
}

export interface SessionRecordInput {
  studentRef: string;
  notes: string;
  actionPlan: string;
  followUpDate?: string;
}

export async function saveSessionRecord(
  counselorId: string,
  bookingId: string,
  data: SessionRecordInput
): Promise<SessionRecordItem> {
  if (!data.notes.trim()) {
    throw new ApiError("Validation", "Session notes are required.");
  }

  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users as DbUser);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can save session records.");
  }

  const { data: bookingRow } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();

  if (!bookingRow) {
    throw new ApiError("NotFound", "Booking not found.");
  }

  const booking = toBookingFromDb(bookingRow as DbBooking);
  if (booking.counselorId !== counselorId) {
    throw new ApiError("NotAuthorized", "You can only record notes for your own bookings.");
  }
  if (booking.status !== "approved" && booking.status !== "completed") {
    throw new ApiError("Conflict", "Session records can only be saved for approved bookings.");
  }

  const nowIso = new Date().toISOString();

  const { data: existing } = await supabase
    .from("session_records")
    .select("*")
    .eq("booking_id", bookingId)
    .is("deleted_at", null)
    .maybeSingle();

  let saved: SessionRecordItem;

  if (existing) {
    await supabase
      .from("session_records")
      .update({
        student_ref: data.studentRef.trim() || (existing as DbSessionRecord).student_ref,
        notes: data.notes.trim(),
        action_plan: data.actionPlan.trim(),
        follow_up_date: data.followUpDate || null,
        updated_at: nowIso,
      })
      .eq("id", (existing as DbSessionRecord).id);

    saved = {
      ...toSessionRecordFromDb(existing as DbSessionRecord),
      studentRef: data.studentRef.trim() || (existing as DbSessionRecord).student_ref,
      notes: data.notes.trim(),
      actionPlan: data.actionPlan.trim(),
      followUpDate: data.followUpDate || undefined,
      updatedAt: nowIso,
    };
  } else {
    const { data: anyExisting } = await supabase
      .from("session_records")
      .select("*")
      .eq("booking_id", bookingId)
      .maybeSingle();

    if (anyExisting) {
      throw new ApiError("Conflict", "A session record already exists for this booking.");
    }

    const created: DbSessionRecord = {
      id: makeId("rec"),
      booking_id: bookingId,
      counselor_id: counselorId,
      student_id: booking.studentId,
      student_ref: data.studentRef.trim() || booking.studentName,
      notes: data.notes.trim(),
      action_plan: data.actionPlan.trim(),
      follow_up_date: data.followUpDate || null,
      created_at: nowIso,
      updated_at: nowIso,
      deleted_at: null,
    };

    const { data: inserted } = await supabase
      .from("session_records")
      .insert(created)
      .select()
      .single();
    saved = toSessionRecordFromDb(inserted as DbSessionRecord);
  }

  // Automatically mark booking completed
  await supabase
    .from("bookings")
    .update({ status: "completed", updated_at: nowIso })
    .eq("id", bookingId);

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: saved.id ? "session_record_created" : "session_record_updated",
    entity_type: "session_record",
    entity_id: saved.id,
    at: nowIso,
  });

  void syncSessionRecord(saved);
  void syncBooking({ ...booking, status: "completed" as const, updatedAt: nowIso });
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: saved.id ? "session_record_created" : "session_record_updated",
    entityType: "session_record",
    entityId: saved.id,
    at: nowIso,
  });

  return saved;
}

export async function softDeleteSessionRecord(
  counselorId: string,
  recordId: string
): Promise<void> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users as DbUser);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can delete session records.");
  }

  const { data: record } = await supabase
    .from("session_records")
    .select("*")
    .eq("id", recordId)
    .single();

  if (!record || (record as DbSessionRecord).deleted_at !== null) {
    throw new ApiError("NotFound", "Session record not found.");
  }

  const sessionRecord = toSessionRecordFromDb(record as DbSessionRecord);
  if (sessionRecord.counselorId !== counselorId) {
    throw new ApiError("NotAuthorized", "You can only delete your own session records.");
  }

  const nowIso = new Date().toISOString();

  await supabase
    .from("session_records")
    .update({ deleted_at: nowIso, updated_at: nowIso })
    .eq("id", recordId);

  void softDeleteSyncSessionRecord(recordId, nowIso);

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: "session_record_deleted",
    entity_type: "session_record",
    entity_id: recordId,
    at: nowIso,
  });

  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: "session_record_deleted",
    entityType: "session_record",
    entityId: recordId,
    at: nowIso,
  });
}

export async function listSessionRecords(counselorId: string): Promise<SessionRecordItem[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users as DbUser);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can list session records.");
  }

  const { data: records } = await supabase
    .from("session_records")
    .select("*")
    .eq("counselor_id", counselorId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (!records) return [];
  return records.map((r) => toSessionRecordFromDb(r as DbSessionRecord));
}

// ============================================================================
// STAGE 3: DOCUMENTS, ADMIN CONSOLE & RESOURCES
// ============================================================================

export async function uploadDocument(
  counselorId: string,
  file: File,
  meta: {
    studentRef: string;
    docType: string;
    extracted: DocumentItem["extracted"];
  }
): Promise<DocumentItem> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", counselorId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const counselor = toUserFromDb(users as DbUser);
  if (counselor.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can upload documents.");
  }

  if (!meta.studentRef.trim() || !meta.docType.trim()) {
    throw new ApiError("Validation", "Sample student reference and document type are required.");
  }

  // Upload file to Supabase Storage
  const fileExt = file.name.split(".").pop() ?? "pdf";
  const filePath = `${counselorId}/${makeId("doc")}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(filePath, file);

  if (uploadError) {
    throw new ApiError("Validation", uploadError.message);
  }

  const { data: urlData } = supabase.storage.from("documents").getPublicUrl(filePath);

  const nowIso = new Date().toISOString();

  const doc: DbDocument = {
    id: makeId("doc"),
    uploaded_by_id: counselorId,
    student_ref: meta.studentRef.trim(),
    doc_type: meta.docType.trim(),
    file_name: file.name,
    extracted: meta.extracted,
    status: "uploaded",
    reviewer_id: undefined,
    reject_reason: undefined,
    file_ref_id: filePath,
    file_url: urlData.publicUrl,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const { data: inserted, error: insertError } = await supabase
    .from("documents")
    .insert(doc)
    .select()
    .single();
  if (insertError) throw new ApiError("Validation", insertError.message);

  const insertedDoc = toDocumentFromDb(inserted as DbDocument);

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: counselorId,
    action: "document_uploaded",
    entity_type: "document",
    entity_id: insertedDoc.id,
    at: nowIso,
  });

  void syncDocument(insertedDoc);
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: counselorId,
    action: "document_uploaded",
    entityType: "document",
    entityId: insertedDoc.id,
    at: nowIso,
  });

  return insertedDoc;
}

export async function listDocuments(userId: string): Promise<DocumentItem[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const user = toUserFromDb(users as DbUser);
  if (user.role !== "counselor" && user.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only counselors and admins can list documents.");
  }

  const { data: docs } = await supabase
    .from("documents")
    .select("*")
    .order("created_at", { ascending: false });

  if (!docs) return [];
  return docs.map((d) => toDocumentFromDb(d as DbDocument));
}

export async function reviewDocument(
  reviewerId: string,
  docId: string,
  status: "verified" | "rejected",
  reason?: string
): Promise<DocumentItem> {
  if (status === "rejected" && (!reason || !reason.trim())) {
    throw new ApiError("Validation", "A rejection reason is required.");
  }

  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", reviewerId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const reviewer = toUserFromDb(users as DbUser);
  if (reviewer.role !== "counselor") {
    throw new ApiError("NotAuthorized", "Only counselors can review documents.");
  }

  const { data: doc } = await supabase
    .from("documents")
    .select("*")
    .eq("id", docId)
    .single();

  if (!doc) {
    throw new ApiError("NotFound", "Document not found.");
  }

  const document = toDocumentFromDb(doc as DbDocument);
  const nowIso = new Date().toISOString();

  await supabase
    .from("documents")
    .update({
      status,
      reviewer_id: reviewerId,
      reject_reason: status === "rejected" ? reason?.trim() : undefined,
      updated_at: nowIso,
    })
    .eq("id", docId);

  await supabase.from("notifications").insert({
    id: makeId("notif"),
    user_id: document.uploadedById,
    type: "document_reviewed",
    message: `Document "${document.fileName}" was marked ${status}.`,
    read_at: null,
    created_at: nowIso,
  });

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: reviewerId,
    action: `document_${status}`,
    entity_type: "document",
    entity_id: docId,
    at: nowIso,
  });

  const reviewedDoc = {
    ...document,
    status,
    reviewerId,
    rejectReason: status === "rejected" ? reason?.trim() : undefined,
    updatedAt: nowIso,
  };

  void syncDocument(reviewedDoc);
  void syncNotification({
    id: makeId("notif"),
    userId: document.uploadedById,
    type: "document_reviewed",
    message: `Document "${document.fileName}" was marked ${status}.`,
    readAt: null,
    createdAt: nowIso,
  });
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: reviewerId,
    action: `document_${status}`,
    entityType: "document",
    entityId: docId,
    at: nowIso,
  });

  return reviewedDoc;
}

export async function inviteCounselor(
  adminId: string,
  name: string,
  email: string,
  initialPassword: string
): Promise<PublicUser> {
  if (!name.trim() || !email.trim()) {
    throw new ApiError("Validation", "Name and email are required.");
  }
  if (initialPassword.length < 8) {
    throw new ApiError("Validation", "Initial password must be at least 8 characters.");
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(initialPassword, salt);

  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const admin = toUserFromDb(users as DbUser);
  if (admin.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only admins can invite counselors.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  const { data: existing } = await supabase
    .from("users")
    .select("*")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (existing) {
    throw new ApiError("Conflict", "A user with this email already exists.");
  }

  const nowIso = new Date().toISOString();

  const newUser: DbUser = {
    id: makeId("user"),
    role: "counselor",
    name: name.trim(),
    email: normalizedEmail,
    department: "Clinical Counseling",
    password_hash: passwordHash,
    salt,
    must_change_password: false,
    failed_attempts: 0,
    locked_until: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const { data: inserted } = await supabase
    .from("users")
    .insert(newUser)
    .select()
    .single();

  const createdUser = toUserFromDb(inserted as DbUser);

  await supabase.from("roster").insert({
    id: makeId("roster"),
    counselor_id: createdUser.id,
    name: createdUser.name,
    phone: "+91 (555) 0100",
    on_duty: false,
    created_at: nowIso,
    updated_at: nowIso,
  });

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: adminId,
    action: "counselor_invited",
    entity_type: "user",
    entity_id: createdUser.id,
    at: nowIso,
  });

  void syncUser(createdUser);
  void syncRosterEntry({
    id: makeId("roster"),
    counselorId: createdUser.id,
    name: createdUser.name,
    phone: "+91 (555) 0100",
    onDuty: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: adminId,
    action: "counselor_invited",
    entityType: "user",
    entityId: createdUser.id,
    at: nowIso,
  });

  return toPublicUserFromDb(inserted as DbUser);
}

export async function listUsers(adminId: string): Promise<PublicUser[]> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const admin = toUserFromDb(users as DbUser);
  if (admin.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only admins can list users.");
  }

  const { data: allUsers } = await supabase.from("users").select("*");
  if (!allUsers) return [];
  return allUsers.map((u) => toPublicUserFromDb(u as DbUser));
}

export async function listResources(userId?: string): Promise<Resource[]> {
  const { data: resources } = await supabase
    .from("resources")
    .select("*");

  if (!resources) return [];

  if (!userId) {
    return resources
      .filter((r) => (r as DbResource).published)
      .map((r) => toResourceFromDb(r as DbResource));
  }

  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (users) {
    const user = toUserFromDb(users as DbUser);
    if (user.role === "admin" || user.role === "counselor") {
      return resources.map((r) => toResourceFromDb(r as DbResource));
    }
  }

  return resources
    .filter((r) => (r as DbResource).published)
    .map((r) => toResourceFromDb(r as DbResource));
}

export async function setResourcePublished(
  adminId: string,
  resourceId: string,
  published: boolean
): Promise<Resource> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const admin = toUserFromDb(users as DbUser);
  if (admin.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only admins can publish resources.");
  }

  const { data: res } = await supabase
    .from("resources")
    .select("*")
    .eq("id", resourceId)
    .single();

  if (!res) {
    throw new ApiError("NotFound", "Resource not found.");
  }

  const nowIso = new Date().toISOString();

  await supabase
    .from("resources")
    .update({ published, updated_at: nowIso })
    .eq("id", resourceId);

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: adminId,
    action: published ? "resource_published" : "resource_unpublished",
    entity_type: "resource",
    entity_id: resourceId,
    at: nowIso,
  });

  const publishedResource = {
    ...toResourceFromDb(res as DbResource),
    published,
    updatedAt: nowIso,
  };

  void syncResource(publishedResource);
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: adminId,
    action: published ? "resource_published" : "resource_unpublished",
    entityType: "resource",
    entityId: resourceId,
    at: nowIso,
  });

  return publishedResource;
}

export async function listRoster(): Promise<RosterEntry[]> {
  const { data: roster } = await supabase.from("roster").select("*");
  if (!roster) return [];
  return roster.map((r) => toRosterEntryFromDb(r as DbRosterEntry));
}

export async function setRosterEntry(
  adminId: string,
  entryId: string,
  onDuty: boolean
): Promise<RosterEntry> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const admin = toUserFromDb(users as DbUser);
  if (admin.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only admins can update roster.");
  }

  const { data: entry } = await supabase
    .from("roster")
    .select("*")
    .eq("id", entryId)
    .single();

  if (!entry) {
    throw new ApiError("NotFound", "Roster entry not found.");
  }

  const nowIso = new Date().toISOString();

  await supabase
    .from("roster")
    .update({ on_duty: onDuty, updated_at: nowIso })
    .eq("id", entryId);

  await supabase.from("audit").insert({
    id: makeId("audit"),
    actor_id: adminId,
    action: "roster_updated",
    entity_type: "roster",
    entity_id: entryId,
    at: nowIso,
  });

  const updatedEntry = {
    ...toRosterEntryFromDb(entry as DbRosterEntry),
    onDuty,
    updatedAt: nowIso,
  };

  void syncRosterEntry(updatedEntry);
  void syncAuditEvent({
    id: makeId("audit"),
    actorId: adminId,
    action: "roster_updated",
    entityType: "roster",
    entityId: entryId,
    at: nowIso,
  });

  return updatedEntry;
}

export function formatPrivacyCount(count: number): string {
  return count < 5 ? "Fewer than 5" : String(count);
}

export async function getAdminSummary(adminId: string) {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const admin = toUserFromDb(users as DbUser);
  if (admin.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only admins can view summary.");
  }

  const [allUsers, allBookings, allResources, allRoster] = await Promise.all([
    supabase.from("users").select("*"),
    supabase.from("bookings").select("*"),
    supabase.from("resources").select("*"),
    supabase.from("roster").select("*"),
  ]);

  const usersList = allUsers.data ?? [];
  const bookingsList = allBookings.data ?? [];
  const resourcesList = allResources.data ?? [];
  const rosterList = allRoster.data ?? [];

  return {
    students: formatPrivacyCount(usersList.filter((u) => (u as DbUser).role === "student").length),
    counselors: formatPrivacyCount(usersList.filter((u) => (u as DbUser).role === "counselor").length),
    totalBookings: formatPrivacyCount(bookingsList.length),
    publishedResources: formatPrivacyCount(resourcesList.filter((r) => (r as DbResource).published).length),
    onDutyCount: formatPrivacyCount(rosterList.filter((r) => (r as DbRosterEntry).on_duty).length),
  };
}

export async function resetDemoData(adminId: string): Promise<void> {
  const { data: users } = await supabase
    .from("users")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!users) {
    throw new ApiError("NotAuthorized", "Authentication required.");
  }

  const admin = toUserFromDb(users as DbUser);
  if (admin.role !== "admin") {
    throw new ApiError("NotAuthorized", "Only admins can reset demo data.");
  }

  // Delete all data except users (keep seed users)
  await supabase.from("audit").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("roster").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("resources").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("documents").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("session_records").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("messages").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("conversations").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("notifications").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("bookings").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("slots").delete().neq("id", "00000000-0000-0000-0000-000000000000");
}

// ============================================================================
// STAGE 4: REAL-TIME MESSAGING EXTENSIONS (read receipts, presence, queue)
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
    throw new ApiError("NotAuthorized", "Authentication required.");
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
    throw new ApiError("NotAuthorized", "Authentication required.");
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

export type { AuditEvent } from "@/data/sampleData";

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

  const { data, error } = await supabase.rpc("upsert_student_registration", {
    p_id: payload.id,
    p_email: normalizedEmail,
    p_firstname: payload.firstname.trim(),
    p_lastname: payload.lastname.trim(),
    p_year: payload.year,
    p_semester: payload.semester,
    p_batch: payload.batch.trim(),
    p_avatar_url: payload.avatarUrl ?? null,
  });

  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    throw new ApiError("Validation", error?.message || "Failed to save student profile.");
  }

  const registeredUser = toPublicUserFromDb(row as DbUser);
  void syncUser(registeredUser);

  return registeredUser;
}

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
