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
import { generateSalt, hashPassword } from "@/lib/crypto";
import { getCurrentUser } from "@/lib/auth";
import { savePdfFile } from "@/lib/files";
import { readCollection, resetDemoStore, withTransaction } from "@/lib/store";
import { formatISTDateTime, getISTDayKeyByOffset, getISTDateKey, istDateTimeToUTC } from "@/lib/time";
import { supabase } from "@/integrations/supabase/client";
import { pushServerAction } from "@/lib/dbSync";

export type ApiErrorCode = "NotAuthorized" | "NotFound" | "Conflict" | "Validation" | "Locked";

export class ApiError extends Error {
  code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = code;
    this.code = code;
  }
}

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

function isUuid(val?: string | null): boolean {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return makeId("notif");
}

async function syncNotificationToSupabase(notif: NotificationItem): Promise<void> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user?.id) return;
    if (!isUuid(notif.userId)) return;

    await supabase.from("notifications").insert({
      id: isUuid(notif.id) ? notif.id : crypto.randomUUID(),
      user_id: notif.userId,
      type: notif.type,
      message: notif.message,
      booking_id: isUuid(notif.bookingId) ? notif.bookingId : null,
      read_at: notif.readAt,
      created_at: notif.createdAt,
    });
  } catch {
    // Best-effort Supabase sync; local store remains authoritative fallback
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toPublicUser(user: User): PublicUser {
  const { passwordHash: _ph, salt: _s, ...pub } = user;
  return pub;
}

function requireUser(users: User[], userId: string): User {
  const user = users.find((u) => u.id === userId);
  if (user) return user;

  // Fallback for newly registered or OAuth-authenticated users whose session
  // exists even if the local users collection hasn't been hydrated yet.
  const sessionUser = getCurrentUser();
  if (sessionUser.id && sessionUser.id === userId) {
    const nowIso = new Date().toISOString();
    const hydrated: User = {
      ...sessionUser,
      passwordHash: "",
      salt: "",
      mustChangePassword: false,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: sessionUser.createdAt || nowIso,
      updatedAt: sessionUser.updatedAt || nowIso,
    };
    users.push(hydrated);
    return hydrated;
  }

  throw new ApiError("NotAuthorized", "Authentication required.");
}

function requireRole(users: User[], userId: string, roles: User["role"][]): User {
  const user = requireUser(users, userId);
  if (!roles.includes(user.role)) {
    throw new ApiError("NotAuthorized", "You are not authorized to perform this action.");
  }
  return user;
}

function expirePastRequestsInDraft(
  bookings: Booking[],
  notifications: NotificationItem[],
  nowIso: string
): boolean {
  const nowMs = new Date(nowIso).getTime();
  let changed = false;
  for (const b of bookings) {
    if (b.status === "requested" && new Date(b.startsAt).getTime() <= nowMs) {
      b.status = "declined";
      b.declineReason = "expired";
      b.decidedAt = nowIso;
      b.updatedAt = nowIso;
      notifications.push({
        id: makeId("notif"),
        userId: b.studentId,
        type: "booking_declined",
        message: `Your request with ${b.counselorName} expired because the slot start time passed.`,
        bookingId: b.id,
        readAt: null,
        createdAt: nowIso,
      });
      changed = true;
    }
  }
  return changed;
}

// ============================================================================
// STAGE 1: SLOTS, BOOKINGS, CONTENTION & NOTIFICATIONS
// ============================================================================

export interface SlotInput {
  dateKey: string;
  startTime: string;
  endTime: string;
}

export async function openSlots(counselorId: string, slotInputs: SlotInput[]): Promise<Slot[]> {
  return withTransaction(["users", "slots", "audit"], (draft) => {
    const counselor = requireRole(draft.users, counselorId, ["counselor"]);
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const opened: Slot[] = [];

    for (const input of slotInputs) {
      const startsAt = istDateTimeToUTC(input.dateKey, input.startTime);
      const endsAt = istDateTimeToUTC(input.dateKey, input.endTime);

      if (new Date(startsAt).getTime() <= nowMs) {
        throw new ApiError("Validation", "Cannot open a slot in the past.");
      }

      const existing = draft.slots.find(
        (s) => s.counselorId === counselorId && s.startsAt === startsAt
      );

      if (existing) {
        if (existing.status === "booked") {
          throw new ApiError("Conflict", "Cannot modify a slot that is already booked.");
        }
        existing.status = "open";
        existing.updatedAt = nowIso;
        opened.push(existing);
      } else {
        const created: Slot = {
          id: makeId("slot"),
          counselorId,
          counselorName: counselor.name,
          startsAt,
          endsAt,
          status: "open",
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        draft.slots.push(created);
        opened.push(created);
      }
    }

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: "slots_opened",
      entityType: "slot",
      entityId: opened.map((s) => s.id).join(","),
      at: nowIso,
    });

    return opened;
  }).then(async (opened) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user?.id === counselorId && opened.length > 0) {
        await supabase.from("slots").upsert(
          opened.map((s) => ({
            id: s.id,
            counselor_id: s.counselorId,
            counselor_name: s.counselorName,
            starts_at: s.startsAt,
            ends_at: s.endsAt,
            status: s.status,
            created_at: s.createdAt,
            updated_at: s.updatedAt,
          })),
          { onConflict: "id" }
        );
      }
    } catch {
      // Best-effort Supabase sync; local store remains authoritative fallback
    }
    if (opened.length > 0) {
      void pushServerAction("openSlots", counselorId, { slots: opened }).catch((err) =>
        console.warn("[dbSync] openSlots failed:", err)
      );
    }
    return opened;
  });
}

export async function closeSlot(counselorId: string, slotId: string): Promise<Slot> {
  return withTransaction(["users", "slots", "bookings", "notifications", "audit"], (draft) => {
    requireRole(draft.users, counselorId, ["counselor"]);
    const slot = draft.slots.find((s) => s.id === slotId);
    if (!slot) throw new ApiError("NotFound", "Slot not found.");
    if (slot.counselorId !== counselorId) {
      throw new ApiError("NotAuthorized", "You can only manage your own slots.");
    }
    if (slot.status === "booked") {
      throw new ApiError("Conflict", "Cannot close a booked slot.");
    }

    const nowIso = new Date().toISOString();
    slot.status = "closed";
    slot.updatedAt = nowIso;

    // Decline any pending requests on this slot with reason slot_closed
    for (const b of draft.bookings) {
      if (b.slotId === slotId && b.status === "requested") {
        b.status = "declined";
        b.declineReason = "slot_closed";
        b.decidedAt = nowIso;
        b.updatedAt = nowIso;
        draft.notifications.push({
          id: makeId("notif"),
          userId: b.studentId,
          type: "booking_declined",
          message: `Slot with ${slot.counselorName} was closed by the counselor.`,
          bookingId: b.id,
          readAt: null,
          createdAt: nowIso,
        });
      }
    }

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: "slot_closed",
      entityType: "slot",
      entityId: slotId,
      at: nowIso,
    });

    return slot;
  }).then(async (closedSlot) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user?.id === counselorId) {
        await supabase
          .from("slots")
          .update({ status: "closed", updated_at: closedSlot.updatedAt })
          .eq("id", closedSlot.id)
          .eq("counselor_id", counselorId);

        await supabase
          .from("bookings")
          .update({
            status: "declined",
            decline_reason: "slot_closed",
            decided_at: closedSlot.updatedAt,
            updated_at: closedSlot.updatedAt,
          })
          .eq("slot_id", closedSlot.id)
          .eq("status", "requested");
      }
    } catch {
      // Best-effort Supabase sync; local store remains authoritative fallback
    }
    void pushServerAction("closeSlot", counselorId, {
      slotId: closedSlot.id,
    }).catch((err) => console.warn("[dbSync] closeSlot failed:", err));
    return closedSlot;
  });
}

export async function listCounselorSlots(counselorId: string, dayOffset: number): Promise<Slot[]> {
  const users = await readCollection("users");
  requireRole(users, counselorId, ["counselor"]);
  const localSlots = await readCollection("slots");
  const targetDayKey = getISTDayKeyByOffset(dayOffset);

  const mergedByKey = new Map<string, Slot>();
  for (const s of localSlots) {
    if (s.counselorId === counselorId) {
      mergedByKey.set(`${s.counselorId}|${s.startsAt}`, s);
    }
  }

  try {
    const { data: remoteSlots } = await supabase
      .from("slots")
      .select("*")
      .eq("counselor_id", counselorId);

    if (remoteSlots && remoteSlots.length > 0) {
      for (const r of remoteSlots) {
        const mapped: Slot = {
          id: r.id,
          counselorId: r.counselor_id,
          counselorName: r.counselor_name,
          startsAt: r.starts_at,
          endsAt: r.ends_at,
          status: r.status,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
        const key = `${mapped.counselorId}|${mapped.startsAt}`;
        const existing = mergedByKey.get(key);
        if (!existing || new Date(mapped.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
          mergedByKey.set(key, mapped);
        }
      }
    }
  } catch {
    // Best-effort Supabase read; continue with local slots
  }

  return Array.from(mergedByKey.values())
    .filter((s) => s.counselorId === counselorId && getISTDateKey(s.startsAt) === targetDayKey)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export async function listOpenSlots(dayOffset: number): Promise<Slot[]> {
  const localSlots = await readCollection("slots");
  const targetDayKey = getISTDayKeyByOffset(dayOffset);
  const nowMs = Date.now();

  const mergedByKey = new Map<string, Slot>();
  for (const s of localSlots) {
    mergedByKey.set(`${s.counselorId}|${s.startsAt}`, s);
  }

  try {
    const { data: remoteSlots } = await supabase
      .from("slots")
      .select("*");

    if (remoteSlots && remoteSlots.length > 0) {
      for (const r of remoteSlots) {
        const mapped: Slot = {
          id: r.id,
          counselorId: r.counselor_id,
          counselorName: r.counselor_name,
          startsAt: r.starts_at,
          endsAt: r.ends_at,
          status: r.status,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
        const key = `${mapped.counselorId}|${mapped.startsAt}`;
        const existing = mergedByKey.get(key);
        if (!existing || new Date(mapped.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
          mergedByKey.set(key, mapped);
        }
      }
    }
  } catch {
    // Best-effort Supabase read; continue with local slots
  }

  return Array.from(mergedByKey.values())
    .filter(
      (s) =>
        s.status !== "closed" &&
        getISTDateKey(s.startsAt) === targetDayKey &&
        new Date(s.startsAt).getTime() > nowMs
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export async function requestBooking(
  studentId: string,
  slotId: string,
  note?: string
): Promise<Booking> {
  const localSlots = await readCollection("slots");
  let remoteSlotToHydrate: Slot | null = null;
  if (!localSlots.some((s) => s.id === slotId)) {
    try {
      const { data: r } = await supabase
        .from("slots")
        .select("*")
        .eq("id", slotId)
        .maybeSingle();
      if (r) {
        remoteSlotToHydrate = {
          id: r.id,
          counselorId: r.counselor_id,
          counselorName: r.counselor_name,
          startsAt: r.starts_at,
          endsAt: r.ends_at,
          status: r.status,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
      }
    } catch {
      // Best-effort remote slot lookup
    }
  }

  const created = await withTransaction(["users", "slots", "bookings", "notifications", "audit"], (draft) => {
    const student = requireRole(draft.users, studentId, ["student"]);
    if (remoteSlotToHydrate && !draft.slots.some((s) => s.id === remoteSlotToHydrate!.id)) {
      draft.slots.push(remoteSlotToHydrate);
    }
    const slot = draft.slots.find((s) => s.id === slotId);
    if (!slot) throw new ApiError("NotFound", "Slot not found.");

    const nowIso = new Date().toISOString();
    if (new Date(slot.startsAt).getTime() <= Date.now()) {
      throw new ApiError("Validation", "Cannot request a slot in the past.");
    }
    if (slot.status !== "open") {
      throw new ApiError("Conflict", "This slot is no longer open for requests.");
    }

    const duplicate = draft.bookings.find(
      (b) =>
        b.slotId === slotId &&
        b.studentId === studentId &&
        (b.status === "requested" || b.status === "approved")
    );
    if (duplicate) {
      throw new ApiError("Conflict", "You already have an active request for this slot.");
    }

    const booking: Booking = {
      id: makeId("booking"),
      slotId: slot.id,
      studentId: student.id,
      studentName: student.name,
      counselorId: slot.counselorId,
      counselorName: slot.counselorName,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      status: "requested",
      requestNote: note?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    draft.bookings.push(booking);

    draft.notifications.push({
      id: makeId("notif"),
      userId: slot.counselorId,
      type: "booking_requested",
      message: `${student.name} requested a consultation slot.`,
      bookingId: booking.id,
      readAt: null,
      createdAt: nowIso,
    });

    draft.audit.push({
      id: makeId("audit"),
      actorId: studentId,
      action: "booking_requested",
      entityType: "booking",
      entityId: booking.id,
      at: nowIso,
    });

    return booking;
  });

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user?.id === studentId) {
      await supabase.from("bookings").upsert(
        {
          id: created.id,
          slot_id: created.slotId,
          student_id: created.studentId,
          student_name: created.studentName,
          counselor_id: created.counselorId,
          counselor_name: created.counselorName,
          starts_at: created.startsAt,
          ends_at: created.endsAt,
          status: created.status,
          request_note: created.requestNote ?? null,
          created_at: created.createdAt,
          updated_at: created.updatedAt,
        },
        { onConflict: "id" }
      );
    }
  } catch {
    // Best-effort Supabase sync; local store remains authoritative fallback
  }

  void pushServerAction("requestBooking", studentId, {
    id: created.id,
    slotId: created.slotId,
    note: created.requestNote,
  }).catch((err) => console.warn("[dbSync] requestBooking failed:", err));

  return created;
}

export async function approveBooking(counselorId: string, bookingId: string): Promise<Booking> {
  const [localBookings, localSlots] = await Promise.all([
    readCollection("bookings"),
    readCollection("slots"),
  ]);
  let remoteBookingToHydrate: Booking | null = null;
  let remoteSlotToHydrate: Slot | null = null;

  if (!localBookings.some((b) => b.id === bookingId)) {
    try {
      const { data: rb } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle();
      if (rb) {
        remoteBookingToHydrate = {
          id: rb.id,
          slotId: rb.slot_id,
          studentId: rb.student_id,
          studentName: rb.student_name,
          counselorId: rb.counselor_id,
          counselorName: rb.counselor_name,
          startsAt: rb.starts_at,
          endsAt: rb.ends_at,
          status: rb.status,
          requestNote: rb.request_note ?? undefined,
          declineReason: rb.decline_reason ?? undefined,
          decidedAt: rb.decided_at ?? undefined,
          createdAt: rb.created_at,
          updatedAt: rb.updated_at,
        };
      }
    } catch {
      // Best-effort remote lookup
    }
  }

  const targetSlotId = remoteBookingToHydrate?.slotId ?? localBookings.find((b) => b.id === bookingId)?.slotId;
  if (targetSlotId && !localSlots.some((s) => s.id === targetSlotId)) {
    try {
      const { data: rs } = await supabase
        .from("slots")
        .select("*")
        .eq("id", targetSlotId)
        .maybeSingle();
      if (rs) {
        remoteSlotToHydrate = {
          id: rs.id,
          counselorId: rs.counselor_id,
          counselorName: rs.counselor_name,
          startsAt: rs.starts_at,
          endsAt: rs.ends_at,
          status: rs.status,
          createdAt: rs.created_at,
          updatedAt: rs.updated_at,
        };
      }
    } catch {
      // Best-effort remote lookup
    }
  }

  const txResult = await withTransaction(
    ["users", "slots", "bookings", "notifications", "conversations", "audit"],
    (draft) => {
      const counselor = requireRole(draft.users, counselorId, ["counselor"]);
      if (remoteBookingToHydrate && !draft.bookings.some((b) => b.id === remoteBookingToHydrate!.id)) {
        draft.bookings.push(remoteBookingToHydrate);
      }
      if (remoteSlotToHydrate && !draft.slots.some((s) => s.id === remoteSlotToHydrate!.id)) {
        draft.slots.push(remoteSlotToHydrate);
      }

      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new ApiError("NotFound", "Booking request not found.");
      if (booking.counselorId !== counselorId) {
        throw new ApiError("NotAuthorized", "You can only approve requests for your own slots.");
      }

      const slot = draft.slots.find((s) => s.id === booking.slotId);
      if (!slot) throw new ApiError("NotFound", "Associated slot not found.");

      if (slot.status !== "open") {
        throw new ApiError("Conflict", "This slot is already booked or closed.");
      }
      if (booking.status !== "requested") {
        throw new ApiError("Conflict", "Only pending requests can be approved.");
      }

      const nowIso = new Date().toISOString();

      // Atomic slot & winner update
      slot.status = "booked";
      slot.updatedAt = nowIso;

      booking.status = "approved";
      booking.decidedAt = nowIso;
      booking.updatedAt = nowIso;

      // Notification for winning student
      draft.notifications.push({
        id: makeId("notif"),
        userId: booking.studentId,
        type: "booking_approved",
        message: `Your slot with ${counselor.name} has been approved and booked.`,
        bookingId: booking.id,
        readAt: null,
        createdAt: nowIso,
      });

      // Decline all competing requests on this slot
      let declinedCount = 0;
      for (const other of draft.bookings) {
        if (other.slotId === slot.id && other.id !== booking.id && other.status === "requested") {
          other.status = "declined";
          other.declineReason = "slot_taken";
          other.decidedAt = nowIso;
          other.updatedAt = nowIso;
          declinedCount++;

          draft.notifications.push({
            id: makeId("notif"),
            userId: other.studentId,
            type: "booking_declined",
            message: `The slot with ${counselor.name} was assigned to another student (slot taken).`,
            bookingId: other.id,
            readAt: null,
            createdAt: nowIso,
          });
        }
      }

      // Summary notification for counselor
      draft.notifications.push({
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
      let createdConv: Conversation | null = null;
      const existingConv = draft.conversations.find(
        (c) => c.studentId === booking.studentId && c.counselorId === counselorId
      );
      if (!existingConv) {
        createdConv = {
          id: makeId("conv"),
          studentId: booking.studentId,
          studentName: booking.studentName,
          counselorId,
          counselorName: counselor.name,
          participants: [
            { userId: booking.studentId, lastReadAt: null },
            { userId: counselorId, lastReadAt: nowIso },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        draft.conversations.push(createdConv);
      }

      draft.audit.push({
        id: makeId("audit"),
        actorId: counselorId,
        action: "booking_approved",
        entityType: "booking",
        entityId: booking.id,
        at: nowIso,
      });

      return { booking, slot, createdConv };
    }
  );

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user?.id === counselorId) {
      await supabase
        .from("slots")
        .update({ status: "booked", updated_at: txResult.slot.updatedAt })
        .eq("id", txResult.slot.id);

      await supabase
        .from("bookings")
        .update({
          status: "approved",
          decided_at: txResult.booking.decidedAt,
          updated_at: txResult.booking.updatedAt,
        })
        .eq("id", txResult.booking.id);

      await supabase
        .from("bookings")
        .update({
          status: "declined",
          decline_reason: "slot_taken",
          decided_at: txResult.booking.decidedAt,
          updated_at: txResult.booking.updatedAt,
        })
        .eq("slot_id", txResult.slot.id)
        .neq("id", txResult.booking.id)
        .eq("status", "requested");

      if (txResult.createdConv) {
        await supabase.from("conversations").upsert(
          {
            id: txResult.createdConv.id,
            student_id: txResult.createdConv.studentId,
            student_name: txResult.createdConv.studentName,
            counselor_id: txResult.createdConv.counselorId,
            counselor_name: txResult.createdConv.counselorName,
            participants: txResult.createdConv.participants,
            created_at: txResult.createdConv.createdAt,
            updated_at: txResult.createdConv.updatedAt,
          },
          { onConflict: "id" }
        );
      }
    }
  } catch {
    // Best-effort Supabase sync
  }

  void pushServerAction("approveBooking", counselorId, {
    bookingId: txResult.booking.id,
  }).catch((err) => console.warn("[dbSync] approveBooking failed:", err));

  return txResult.booking;
}

export async function declineBooking(
  counselorId: string,
  bookingId: string,
  reason = "declined_by_counselor"
): Promise<Booking> {
  const localBookings = await readCollection("bookings");
  let remoteBookingToHydrate: Booking | null = null;
  if (!localBookings.some((b) => b.id === bookingId)) {
    try {
      const { data: rb } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle();
      if (rb) {
        remoteBookingToHydrate = {
          id: rb.id,
          slotId: rb.slot_id,
          studentId: rb.student_id,
          studentName: rb.student_name,
          counselorId: rb.counselor_id,
          counselorName: rb.counselor_name,
          startsAt: rb.starts_at,
          endsAt: rb.ends_at,
          status: rb.status,
          requestNote: rb.request_note ?? undefined,
          declineReason: rb.decline_reason ?? undefined,
          decidedAt: rb.decided_at ?? undefined,
          createdAt: rb.created_at,
          updatedAt: rb.updated_at,
        };
      }
    } catch {
      // Best-effort remote lookup
    }
  }

  const declined = await withTransaction(["users", "bookings", "notifications", "audit"], (draft) => {
    const counselor = requireRole(draft.users, counselorId, ["counselor"]);
    if (remoteBookingToHydrate && !draft.bookings.some((b) => b.id === remoteBookingToHydrate!.id)) {
      draft.bookings.push(remoteBookingToHydrate);
    }
    const booking = draft.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new ApiError("NotFound", "Booking request not found.");
    if (booking.counselorId !== counselorId) {
      throw new ApiError("NotAuthorized", "You can only decline requests for your own slots.");
    }
    if (booking.status !== "requested") {
      throw new ApiError("Conflict", "Only pending requests can be declined.");
    }

    const nowIso = new Date().toISOString();
    booking.status = "declined";
    booking.declineReason = reason;
    booking.decidedAt = nowIso;
    booking.updatedAt = nowIso;

    draft.notifications.push({
      id: makeId("notif"),
      userId: booking.studentId,
      type: "booking_declined",
      message: `Your slot request with ${counselor.name} was declined.`,
      bookingId: booking.id,
      readAt: null,
      createdAt: nowIso,
    });

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: "booking_declined",
      entityType: "booking",
      entityId: booking.id,
      at: nowIso,
    });

    return booking;
  });

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user?.id === counselorId) {
      await supabase
        .from("bookings")
        .update({
          status: "declined",
          decline_reason: declined.declineReason ?? reason,
          decided_at: declined.decidedAt,
          updated_at: declined.updatedAt,
        })
        .eq("id", declined.id);
    }
  } catch {
    // Best-effort Supabase sync
  }

  void pushServerAction("declineBooking", counselorId, {
    bookingId: declined.id,
    reason: declined.declineReason ?? reason,
  }).catch((err) => console.warn("[dbSync] declineBooking failed:", err));

  return declined;
}

export async function cancelBooking(actorId: string, bookingId: string): Promise<Booking> {
  return withTransaction(["users", "slots", "bookings", "notifications", "audit"], (draft) => {
    const actor = requireRole(draft.users, actorId, ["student", "counselor"]);
    const booking = draft.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new ApiError("NotFound", "Booking not found.");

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
    booking.status = "cancelled";
    booking.updatedAt = nowIso;

    if (wasApproved) {
      const slot = draft.slots.find((s) => s.id === booking.slotId);
      if (slot && slot.status === "booked") {
        slot.status = "open";
        slot.updatedAt = nowIso;
      }
    }

    const recipientId = isStudentOwner ? booking.counselorId : booking.studentId;
    const cancelNotification: NotificationItem = {
      id: makeUuid(),
      userId: recipientId,
      type: "booking_cancelled",
      message: `${actor.name} cancelled the appointment scheduled for ${formatISTDateTime(booking.startsAt)}.`,
      bookingId: booking.id,
      readAt: null,
      createdAt: nowIso,
    };
    draft.notifications.push(cancelNotification);

    draft.audit.push({
      id: makeId("audit"),
      actorId,
      action: "booking_cancelled",
      entityType: "booking",
      entityId: booking.id,
      at: nowIso,
    });

    const result = { booking, wasApproved, cancelNotification };
    return result;
  }).then(async ({ booking: cancelledBooking, wasApproved, cancelNotification }) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user?.id === actorId) {
        await supabase
          .from("bookings")
          .update({
            status: "cancelled",
            updated_at: cancelledBooking.updatedAt,
          })
          .eq("id", cancelledBooking.id);

        if (wasApproved) {
          await supabase
            .from("slots")
            .update({
              status: "open",
              updated_at: cancelledBooking.updatedAt,
            })
            .eq("id", cancelledBooking.slotId)
            .eq("status", "booked");
        }

        await syncNotificationToSupabase(cancelNotification);
      }
    } catch {
      // Best-effort Supabase sync; local store remains authoritative fallback
    }
    void pushServerAction("cancelBooking", actorId, {
      bookingId: cancelledBooking.id,
    }).catch((err) => console.warn("[dbSync] cancelBooking failed:", err));
    return cancelledBooking;
  });
}

export async function listBookingsFor(userId: string): Promise<Booking[]> {
  const [users, existingBookings] = await Promise.all([
    readCollection("users"),
    readCollection("bookings"),
  ]);
  const user = requireUser(users, userId);
  const nowMs = Date.now();
  const hasExpired = existingBookings.some(
    (b) => b.status === "requested" && new Date(b.startsAt).getTime() <= nowMs
  );

  const localBookings = hasExpired
    ? await withTransaction(["users", "bookings", "notifications"], (draft) => {
        requireUser(draft.users, userId);
        expirePastRequestsInDraft(draft.bookings, draft.notifications, new Date().toISOString());
        return draft.bookings;
      })
    : existingBookings;

  const mergedById = new Map<string, Booking>();
  for (const b of localBookings) {
    mergedById.set(b.id, b);
  }

  try {
    let query = supabase.from("bookings").select("*");
    if (user.role === "student") {
      query = query.eq("student_id", userId);
    } else if (user.role === "counselor") {
      query = query.eq("counselor_id", userId);
    }
    const { data: remoteBookings } = await query;
    if (remoteBookings && remoteBookings.length > 0) {
      for (const r of remoteBookings) {
        const mapped: Booking = {
          id: r.id,
          slotId: r.slot_id,
          studentId: r.student_id,
          studentName: r.student_name,
          counselorId: r.counselor_id,
          counselorName: r.counselor_name,
          startsAt: r.starts_at,
          endsAt: r.ends_at,
          status: r.status,
          requestNote: r.request_note ?? undefined,
          declineReason: r.decline_reason ?? undefined,
          decidedAt: r.decided_at ?? undefined,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
        const existing = mergedById.get(mapped.id);
        if (!existing || new Date(mapped.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
          mergedById.set(mapped.id, mapped);
        }
      }
    }
  } catch {
    // Best-effort Supabase read; continue with local bookings
  }

  const bookings = Array.from(mergedById.values());

  if (user.role === "student") {
    return bookings
      .filter((b) => b.studentId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  if (user.role === "counselor") {
    return bookings
      .filter((b) => b.counselorId === userId)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  return [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface PendingSlotGroup {
  slot: Slot;
  requests: Booking[];
}

export async function listPendingBySlot(counselorId: string): Promise<PendingSlotGroup[]> {
  const [users, slots, existingBookings] = await Promise.all([
    readCollection("users"),
    readCollection("slots"),
    readCollection("bookings"),
  ]);
  requireRole(users, counselorId, ["counselor"]);
  const nowMs = Date.now();
  const hasExpired = existingBookings.some(
    (b) => b.status === "requested" && new Date(b.startsAt).getTime() <= nowMs
  );

  const bookings = hasExpired
    ? await withTransaction(["users", "bookings", "notifications"], (draft) => {
        requireRole(draft.users, counselorId, ["counselor"]);
        expirePastRequestsInDraft(draft.bookings, draft.notifications, new Date().toISOString());
        return draft.bookings;
      })
    : existingBookings;

  const pending = bookings.filter(
    (b) => b.counselorId === counselorId && b.status === "requested"
  );

  const bySlot = new Map<string, Booking[]>();
  for (const req of pending) {
    const list = bySlot.get(req.slotId) ?? [];
    list.push(req);
    bySlot.set(req.slotId, list);
  }

  const groups: PendingSlotGroup[] = [];
  for (const [slotId, requests] of bySlot.entries()) {
    const slot = slots.find((s) => s.id === slotId);
    if (slot) {
      groups.push({ slot, requests });
    }
  }
  return groups.sort((a, b) => a.slot.startsAt.localeCompare(b.slot.startsAt));
}

export async function listNotifications(userId: string): Promise<NotificationItem[]> {
  const users = await readCollection("users");
  requireUser(users, userId);
  const localNotifications = (await readCollection("notifications")).filter(
    (n) => n.userId === userId
  );

  let remoteNotifications: NotificationItem[] = [];
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user?.id === userId && isUuid(userId)) {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (data) {
        remoteNotifications = data.map((row) => ({
          id: row.id,
          userId: row.user_id,
          type: row.type as NotificationItem["type"],
          message: row.message,
          bookingId: row.booking_id ?? undefined,
          readAt: row.read_at,
          createdAt: row.created_at ?? new Date().toISOString(),
        }));
      }
    }
  } catch {
    // Best-effort Supabase read; local store remains authoritative fallback
  }

  const byId = new Map<string, NotificationItem>();
  for (const n of remoteNotifications) {
    byId.set(n.id, n);
  }
  for (const n of localNotifications) {
    const remote = byId.get(n.id);
    if (!remote) {
      byId.set(n.id, n);
    } else if (!remote.readAt && n.readAt) {
      // Keep a local read receipt until the server stores it.
      byId.set(n.id, { ...remote, readAt: n.readAt });
    }
  }

  return Array.from(byId.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  const readAt = new Date().toISOString();
  await withTransaction(["users", "notifications"], (draft) => {
    requireUser(draft.users, userId);
    const notif = draft.notifications.find((n) => n.id === id && n.userId === userId);
    if (notif && !notif.readAt) {
      notif.readAt = readAt;
    }
  });

  if (isUuid(id)) {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user?.id === userId) {
        await supabase
          .from("notifications")
          .update({ read_at: readAt })
          .eq("id", id)
          .eq("user_id", userId)
          .is("read_at", null);
      }
    } catch {
      // Best-effort Supabase sync
    }
    }
    void pushServerAction("markNotificationRead", userId, {
      notificationId: id,
    }).catch((err) => console.warn("[dbSync] markNotificationRead failed:", err));
  }
  
  export async function checkUpcomingSessionReminders(
  userId: string
): Promise<NotificationItem[]> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const createdReminders = await withTransaction(
    ["users", "bookings", "notifications"],
    (draft) => {
      const user = requireUser(draft.users, userId);
      if (user.role !== "student") {
        return [] as NotificationItem[];
      }

      const newReminders: NotificationItem[] = [];
      const upcomingBookings = draft.bookings.filter(
        (b) => b.studentId === userId && b.status === "approved"
      );

      for (const booking of upcomingBookings) {
        const startMs = new Date(booking.startsAt).getTime();
        const diffMs = startMs - nowMs;
        if (diffMs <= 0 || diffMs > ONE_HOUR_MS) {
          continue;
        }

        const alreadyNotified = draft.notifications.some(
          (n) =>
            n.userId === userId &&
            n.type === "session_reminder" &&
            n.bookingId === booking.id
        );
        if (alreadyNotified) {
          continue;
        }

        const minsRemaining = Math.max(1, Math.round(diffMs / 60000));
        const timeLabel = formatISTDateTime(booking.startsAt);
        const message =
          minsRemaining >= 55
            ? `Reminder: Your session with ${booking.counselorName} is in about 1 hour (${timeLabel}).`
            : `Reminder: Your session with ${booking.counselorName} starts in ${minsRemaining} minute${minsRemaining === 1 ? "" : "s"} (${timeLabel}).`;

        const reminder: NotificationItem = {
          id: makeUuid(),
          userId,
          type: "session_reminder",
          message,
          bookingId: booking.id,
          readAt: null,
          createdAt: nowIso,
        };
        draft.notifications.push(reminder);
        newReminders.push(reminder);
      }

      return newReminders;
    }
  );

  for (const reminder of createdReminders) {
    await syncNotificationToSupabase(reminder);
  }

  return createdReminders;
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
  const users = await readCollection("users");
  const user = requireRole(users, userId, ["student", "counselor"]);
  const localConversations = await readCollection("conversations");
  const localMessages = await readCollection("messages");

  const mergedConvMap = new Map<string, Conversation>();
  for (const c of localConversations) {
    if (c.studentId === user.id || c.counselorId === user.id) {
      mergedConvMap.set(c.id, c);
    }
  }

  try {
    let query = supabase.from("conversations").select("*");
    if (user.role === "student") {
      query = query.eq("student_id", userId);
    } else if (user.role === "counselor") {
      query = query.eq("counselor_id", userId);
    }
    const { data: remoteConvs } = await query;
    if (remoteConvs && remoteConvs.length > 0) {
      for (const rc of remoteConvs) {
        const mapped: Conversation = {
          id: rc.id,
          studentId: rc.student_id,
          studentName: rc.student_name,
          counselorId: rc.counselor_id,
          counselorName: rc.counselor_name,
          participants: rc.participants ?? [],
          createdAt: rc.created_at,
          updatedAt: rc.updated_at,
        };
        const existing = mergedConvMap.get(mapped.id);
        if (!existing || new Date(mapped.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
          mergedConvMap.set(mapped.id, mapped);
        }
      }
    }
  } catch {
    // Best-effort remote conversation read
  }

  const mergedMsgMap = new Map<string, MessageItem>();
  for (const m of localMessages) {
    mergedMsgMap.set(m.id, m);
  }

  try {
    const { data: remoteMsgs } = await supabase.from("messages").select("*");
    if (remoteMsgs && remoteMsgs.length > 0) {
      for (const rm of remoteMsgs) {
        const mappedMsg: MessageItem = {
          id: rm.id,
          conversationId: rm.conversation_id,
          senderId: rm.sender_id,
          senderName: rm.sender_name,
          body: rm.body,
          sentAt: rm.sent_at,
        };
        mergedMsgMap.set(mappedMsg.id, mappedMsg);
      }
    }
  } catch {
    // Best-effort remote messages read
  }

  const mine = Array.from(mergedConvMap.values());
  const messages = Array.from(mergedMsgMap.values());

  return mine.map((conv) => {
    const participant = conv.participants.find((p) => p.userId === user.id);
    const lastReadMs = participant?.lastReadAt ? new Date(participant.lastReadAt).getTime() : 0;

    const unreadCount = messages.filter(
      (m) =>
        m.conversationId === conv.id &&
        m.senderId !== user.id &&
        new Date(m.sentAt).getTime() > lastReadMs
    ).length;

    return {
      ...conv,
      unreadCount,
      canSend: true,
    };
  });
}

// ============================================================================
// Conversation creation (direct messaging without a booking)
// ============================================================================

export async function createConversation(
  studentId: string,
  counselorId: string,
  studentName: string,
  counselorName: string
): Promise<Conversation> {
  const users = await readCollection("users");
  requireRole(users, studentId, ["student"]);

  const counselor = users.find((u) => u.id === counselorId && u.role === "counselor");
  if (!counselor) {
    throw new ApiError("NotFound", "Counselor not found.");
  }

  const nowIso = new Date().toISOString();

  const created = await withTransaction(["users", "conversations"], (draft) => {
    // Check if a conversation already exists between these two participants
    const existingConv = draft.conversations.find(
      (c) =>
        c.studentId === studentId && c.counselorId === counselorId
    );
    if (existingConv) {
      return existingConv;
    }

    const conv: Conversation = {
      id: makeId("conv"),
      studentId,
      studentName,
      counselorId,
      counselorName: counselor.name,
      participants: [
        { userId: studentId, lastReadAt: null },
        { userId: counselorId, lastReadAt: null },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    draft.conversations.push(conv);
    return conv;
  });

  void pushServerAction("createConversation", studentId, {
    id: created.id,
    counselorId,
  }).catch((err) => console.warn("[dbSync] createConversation failed:", err));

  return created as Conversation;
}

export async function getMessages(userId: string, conversationId: string): Promise<MessageItem[]> {
  const users = await readCollection("users");
  requireUser(users, userId);
  const localConvs = await readCollection("conversations");
  let conv = localConvs.find((c) => c.id === conversationId);

  if (!conv) {
    try {
      const { data: rc } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", conversationId)
        .maybeSingle();
      if (rc) {
        conv = {
          id: rc.id,
          studentId: rc.student_id,
          studentName: rc.student_name,
          counselorId: rc.counselor_id,
          counselorName: rc.counselor_name,
          participants: rc.participants ?? [],
          createdAt: rc.created_at,
          updatedAt: rc.updated_at,
        };
      }
    } catch {
      // Best-effort remote lookup
    }
  }

  if (!conv) throw new ApiError("NotFound", "Conversation not found.");
  if (conv.studentId !== userId && conv.counselorId !== userId) {
    throw new ApiError("NotAuthorized", "You are not a participant in this conversation.");
  }

  const localMessages = await readCollection("messages");
  const mergedMsgMap = new Map<string, MessageItem>();
  for (const m of localMessages) {
    if (m.conversationId === conversationId) {
      mergedMsgMap.set(m.id, m);
    }
  }

  try {
    const { data: remoteMsgs } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId);

    if (remoteMsgs && remoteMsgs.length > 0) {
      for (const rm of remoteMsgs) {
        const mapped: MessageItem = {
          id: rm.id,
          conversationId: rm.conversation_id,
          senderId: rm.sender_id,
          senderName: rm.sender_name,
          body: rm.body,
          sentAt: rm.sent_at,
        };
        mergedMsgMap.set(mapped.id, mapped);
      }
    }
  } catch {
    // Best-effort remote messages read
  }

  return Array.from(mergedMsgMap.values()).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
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

  const localConvs = await readCollection("conversations");
  if (!localConvs.some((c) => c.id === conversationId)) {
    try {
      const { data: rc } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", conversationId)
        .maybeSingle();
      if (rc) {
        const hydrated: Conversation = {
          id: rc.id,
          studentId: rc.student_id,
          studentName: rc.student_name,
          counselorId: rc.counselor_id,
          counselorName: rc.counselor_name,
          participants: rc.participants ?? [],
          createdAt: rc.created_at,
          updatedAt: rc.updated_at,
        };
        await withTransaction(["conversations"], (draft) => {
          if (!draft.conversations.some((c) => c.id === hydrated.id)) {
            draft.conversations.push(hydrated);
          }
        });
      }
    } catch {
      // Best-effort hydration
    }
  }

  const sentMessage = await withTransaction(["users", "conversations", "messages", "notifications"], (draft) => {
    const user = requireRole(draft.users, userId, ["student", "counselor"]);
    const conv = draft.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new ApiError("NotFound", "Conversation not found.");
    if (conv.studentId !== userId && conv.counselorId !== userId) {
      throw new ApiError("NotAuthorized", "You are not a participant in this conversation.");
    }

    const nowIso = new Date().toISOString();
    const msg: MessageItem = {
      id: makeId("msg"),
      conversationId,
      senderId: user.id,
      senderName: user.name,
      body: trimmed,
      sentAt: nowIso,
    };
    draft.messages.push(msg);

    const participant = conv.participants.find((p) => p.userId === user.id);
    if (participant) {
      participant.lastReadAt = nowIso;
    }
    conv.updatedAt = nowIso;

    // Notify the other participant of the new message
    const recipientId = conv.studentId === userId ? conv.counselorId : conv.studentId;
    draft.notifications.push({
      id: makeId("notif"),
      userId: recipientId,
      type: "new_message",
      message: `New message from ${user.name}`,
      bookingId: undefined,
      readAt: null,
      createdAt: nowIso,
    });

    return msg;
  });

  try {
    await supabase.from("messages").insert({
      id: sentMessage.id,
      conversation_id: sentMessage.conversationId,
      sender_id: sentMessage.senderId,
      sender_name: sentMessage.senderName,
      body: sentMessage.body,
      sent_at: sentMessage.sentAt,
    });

    await supabase
      .from("conversations")
      .update({ updated_at: sentMessage.sentAt })
      .eq("id", conversationId);
  } catch {
    // Best-effort remote sync; local store remains authoritative fallback
  }

  void pushServerAction("sendMessage", userId, {
    id: sentMessage.id,
    conversationId: sentMessage.conversationId,
    body: sentMessage.body,
  }).catch((err) => console.warn("[dbSync] sendMessage failed:", err));

  return sentMessage;
}

export async function markRead(userId: string, conversationId: string): Promise<void> {
  await withTransaction(["users", "conversations"], (draft) => {
    requireUser(draft.users, userId);
    const conv = draft.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new ApiError("NotFound", "Conversation not found.");
    if (conv.studentId !== userId && conv.counselorId !== userId) {
      throw new ApiError("NotAuthorized", "You are not a participant in this conversation.");
    }

    const participant = conv.participants.find((p) => p.userId === userId);
    const nowIso = new Date().toISOString();
    if (participant) {
      participant.lastReadAt = nowIso;
    } else {
      conv.participants.push({ userId, lastReadAt: nowIso });
    }
  });

  try {
    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);
  } catch {
    // Best-effort remote sync
  }

  void pushServerAction("markRead", userId, { conversationId }).catch((err) =>
    console.warn("[dbSync] markRead failed:", err)
  );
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

  return withTransaction(["users", "bookings", "session_records", "audit"], (draft) => {
    requireRole(draft.users, counselorId, ["counselor"]);
    const booking = draft.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new ApiError("NotFound", "Booking not found.");
    if (booking.counselorId !== counselorId) {
      throw new ApiError("NotAuthorized", "You can only record notes for your own bookings.");
    }
    if (booking.status !== "approved" && booking.status !== "completed") {
      throw new ApiError("Conflict", "Session records can only be saved for approved bookings.");
    }

    const nowIso = new Date().toISOString();
    const existing = draft.session_records.find(
      (r) => r.bookingId === bookingId && r.deletedAt === null
    );

    let saved: SessionRecordItem;
    if (existing) {
      existing.studentRef = data.studentRef.trim() || existing.studentRef;
      existing.notes = data.notes.trim();
      existing.actionPlan = data.actionPlan.trim();
      existing.followUpDate = data.followUpDate || undefined;
      existing.updatedAt = nowIso;
      saved = existing;
    } else {
      // Enforce 1 record per booking
      const anyExisting = draft.session_records.find((r) => r.bookingId === bookingId);
      if (anyExisting) {
        throw new ApiError("Conflict", "A session record already exists for this booking.");
      }

      saved = {
        id: makeId("rec"),
        bookingId,
        counselorId,
        studentId: booking.studentId,
        studentRef: data.studentRef.trim() || booking.studentName,
        notes: data.notes.trim(),
        actionPlan: data.actionPlan.trim(),
        followUpDate: data.followUpDate || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };
      draft.session_records.push(saved);
    }

    // Automatically mark booking completed
    booking.status = "completed";
    booking.updatedAt = nowIso;

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: existing ? "session_record_updated" : "session_record_created",
      entityType: "session_record",
      entityId: saved.id,
      at: nowIso,
    });

    return saved;
  }).then((saved) => {
    void pushServerAction("createOrUpdateSessionRecord", counselorId, {
      record: saved,
    }).catch((err) => console.warn("[dbSync] createOrUpdateSessionRecord failed:", err));
    return saved;
  });
}

export async function softDeleteSessionRecord(
  counselorId: string,
  recordId: string
): Promise<void> {
  await withTransaction(["users", "session_records", "audit"], (draft) => {
    requireRole(draft.users, counselorId, ["counselor"]);
    const record = draft.session_records.find((r) => r.id === recordId);
    if (!record || record.deletedAt !== null) {
      throw new ApiError("NotFound", "Session record not found.");
    }
    if (record.counselorId !== counselorId) {
      throw new ApiError("NotAuthorized", "You can only delete your own session records.");
    }

    const nowIso = new Date().toISOString();
    record.deletedAt = nowIso;
    record.updatedAt = nowIso;

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: "session_record_deleted",
      entityType: "session_record",
      entityId: recordId,
      at: nowIso,
    });
  });

  void pushServerAction("deleteSessionRecord", counselorId, {
    recordId,
  }).catch((err) => console.warn("[dbSync] deleteSessionRecord failed:", err));
}

export async function listSessionRecords(counselorId: string): Promise<SessionRecordItem[]> {
  return withTransaction(["users", "session_records", "audit"], (draft) => {
    requireRole(draft.users, counselorId, ["counselor"]);
    const records = draft.session_records
      .filter((r) => r.counselorId === counselorId && r.deletedAt === null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: "session_records_listed",
      entityType: "session_record",
      entityId: counselorId,
      at: new Date().toISOString(),
    });

    return records;
  });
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
  const users = await readCollection("users");
  requireRole(users, counselorId, ["counselor"]);

  if (!meta.studentRef.trim() || !meta.docType.trim()) {
    throw new ApiError("Validation", "Sample student reference and document type are required.");
  }

  let fileRefId: string;
  try {
    fileRefId = await savePdfFile(file);
  } catch (err) {
    throw new ApiError(
      "Validation",
      err instanceof Error ? err.message : "Invalid PDF file."
    );
  }

  return withTransaction(["users", "documents", "audit"], (draft) => {
    requireRole(draft.users, counselorId, ["counselor"]);
    const nowIso = new Date().toISOString();

    const doc: DocumentItem = {
      id: makeId("doc"),
      uploadedById: counselorId,
      studentRef: meta.studentRef.trim(),
      docType: meta.docType.trim(),
      fileName: file.name,
      extracted: meta.extracted,
      status: "uploaded",
      fileRefId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    draft.documents.push(doc);

    draft.audit.push({
      id: makeId("audit"),
      actorId: counselorId,
      action: "document_uploaded",
      entityType: "document",
      entityId: doc.id,
      at: nowIso,
    });

    return doc;
  }).then((doc) => {
    void pushServerAction("uploadDocument", counselorId, {
      doc,
    }).catch((err) => console.warn("[dbSync] uploadDocument failed:", err));
    return doc;
  });
}

export async function listDocuments(userId: string): Promise<DocumentItem[]> {
  const users = await readCollection("users");
  requireRole(users, userId, ["counselor", "admin"]);
  const docs = await readCollection("documents");
  return docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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

  return withTransaction(["users", "documents", "notifications", "audit"], (draft) => {
    requireRole(draft.users, reviewerId, ["counselor"]);
    const doc = draft.documents.find((d) => d.id === docId);
    if (!doc) throw new ApiError("NotFound", "Document not found.");

    const nowIso = new Date().toISOString();
    doc.status = status;
    doc.reviewerId = reviewerId;
    doc.rejectReason = status === "rejected" ? reason?.trim() : undefined;
    doc.updatedAt = nowIso;

    draft.notifications.push({
      id: makeId("notif"),
      userId: doc.uploadedById,
      type: "document_reviewed",
      message: `Document "${doc.fileName}" was marked ${status}.`,
      readAt: null,
      createdAt: nowIso,
    });

    draft.audit.push({
      id: makeId("audit"),
      actorId: reviewerId,
      action: `document_${status}`,
      entityType: "document",
      entityId: docId,
      at: nowIso,
    });

    return doc;
  }).then((doc) => {
    void pushServerAction("reviewDocument", reviewerId, {
      docId,
      status,
      reason,
    }).catch((err) => console.warn("[dbSync] reviewDocument failed:", err));
    return doc;
  });
}

export async function inviteCounselor(
  adminId: string,
  name: string,
  email: string,
  initialPassword: string,
  phone?: string
): Promise<PublicUser> {
  if (!name.trim() || !email.trim()) {
    throw new ApiError("Validation", "Name and email are required.");
  }
  if (initialPassword.length < 8) {
    throw new ApiError("Validation", "Initial password must be at least 8 characters.");
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(initialPassword, salt);
  const cleanPhone = phone?.trim() || "";

  return withTransaction(["users", "roster", "audit"], (draft) => {
    requireRole(draft.users, adminId, ["admin"]);
    const normalizedEmail = email.trim().toLowerCase();
    const exists = draft.users.some((u) => u.email.toLowerCase() === normalizedEmail);
    if (exists) {
      throw new ApiError("Conflict", "A user with this email already exists.");
    }

    const nowIso = new Date().toISOString();
    const newUser: User = {
      id: makeId("user"),
      role: "counselor",
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      salt,
      mustChangePassword: false,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const rosterId = makeId("roster");
    draft.users.push(newUser);
    draft.roster.push({
      id: rosterId,
      counselorId: newUser.id,
      name: newUser.name,
      phone: cleanPhone,
      email: normalizedEmail,
      onDuty: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    draft.audit.push({
      id: makeId("audit"),
      actorId: adminId,
      action: "counselor_invited",
      entityType: "user",
      entityId: newUser.id,
      at: nowIso,
    });

    return { user: toPublicUser(newUser), rosterId };
  }).then(async ({ user, rosterId }) => {
    await pushServerAction("inviteCounselor", adminId, {
      id: user.id,
      rosterId,
      name: user.name,
      email: user.email,
      initialPassword,
      phone: cleanPhone,
    });
    return user;
  });
}

export async function listUsers(adminId: string): Promise<PublicUser[]> {
  const users = await readCollection("users");
  requireRole(users, adminId, ["admin"]);
  return users.map(toPublicUser);
}

export async function listResources(userId?: string): Promise<Resource[]> {
  const resources = await readCollection("resources");
  if (!userId) {
    return resources.filter((r) => r.published);
  }
  const users = await readCollection("users");
  const user = users.find((u) => u.id === userId);
  if (user && (user.role === "admin" || user.role === "counselor")) {
    return resources;
  }
  return resources.filter((r) => r.published);
}

export async function setResourcePublished(
  adminId: string,
  resourceId: string,
  published: boolean
): Promise<Resource> {
  return withTransaction(["users", "resources", "audit"], (draft) => {
    requireRole(draft.users, adminId, ["admin"]);
    const res = draft.resources.find((r) => r.id === resourceId);
    if (!res) throw new ApiError("NotFound", "Resource not found.");

    const nowIso = new Date().toISOString();
    res.published = published;
    res.updatedAt = nowIso;

    draft.audit.push({
      id: makeId("audit"),
      actorId: adminId,
      action: published ? "resource_published" : "resource_unpublished",
      entityType: "resource",
      entityId: resourceId,
      at: nowIso,
    });

    return res;
  }).then((res) => {
    void pushServerAction("setResourcePublished", adminId, {
      resourceId,
      published,
    }).catch((err) => console.warn("[dbSync] setResourcePublished failed:", err));
    return res;
  });
}

export async function listRoster(): Promise<RosterEntry[]> {
  return readCollection("roster");
}

export async function setRosterEntry(
  adminId: string,
  entryId: string,
  onDuty: boolean
): Promise<RosterEntry> {
  return withTransaction(["users", "roster", "audit"], (draft) => {
    requireRole(draft.users, adminId, ["admin"]);
    const entry = draft.roster.find((r) => r.id === entryId);
    if (!entry) throw new ApiError("NotFound", "Roster entry not found.");

    const nowIso = new Date().toISOString();
    entry.onDuty = onDuty;
    entry.updatedAt = nowIso;

    draft.audit.push({
      id: makeId("audit"),
      actorId: adminId,
      action: "roster_updated",
      entityType: "roster",
      entityId: entryId,
      at: nowIso,
    });

    return entry;
  }).then((entry) => {
    void pushServerAction("setRosterEntry", adminId, {
      rosterId: entryId,
      onDuty,
    }).catch((err) => console.warn("[dbSync] setRosterEntry failed:", err));
    return entry;
  });
}

export async function updateRosterPhone(
  adminId: string,
  entryId: string,
  phone: string
): Promise<RosterEntry> {
  const cleanPhone = phone.trim();
  if (!cleanPhone) {
    throw new ApiError("Validation", "Phone number is required.");
  }

  return withTransaction(["users", "roster", "audit"], (draft) => {
    requireRole(draft.users, adminId, ["admin"]);
    const entry = draft.roster.find((r) => r.id === entryId);
    if (!entry) throw new ApiError("NotFound", "Roster entry not found.");

    const nowIso = new Date().toISOString();
    entry.phone = cleanPhone;
    entry.updatedAt = nowIso;

    draft.audit.push({
      id: makeId("audit"),
      actorId: adminId,
      action: "roster_phone_updated",
      entityType: "roster",
      entityId: entryId,
      at: nowIso,
    });

    return entry;
  }).then((entry) => {
    void pushServerAction("updateRosterPhone", adminId, {
      rosterId: entryId,
      phone: cleanPhone,
    }).catch((err) => console.warn("[dbSync] updateRosterPhone failed:", err));
    return entry;
  });
}

export async function removeRosterEntry(
  adminId: string,
  entryId: string
): Promise<void> {
  return withTransaction(["users", "roster", "audit"], (draft) => {
    requireRole(draft.users, adminId, ["admin"]);
    const index = draft.roster.findIndex((r) => r.id === entryId);
    if (index === -1) throw new ApiError("NotFound", "Roster entry not found.");

    draft.roster.splice(index, 1);

    draft.audit.push({
      id: makeId("audit"),
      actorId: adminId,
      action: "roster_removed",
      entityType: "roster",
      entityId: entryId,
      at: new Date().toISOString(),
    });
  }).then(() => {
    void pushServerAction("removeRosterEntry", adminId, {
      rosterId: entryId,
    }).catch((err) => console.warn("[dbSync] removeRosterEntry failed:", err));
  });
}

export async function addCounselorToRoster(
  adminId: string,
  counselorId: string,
  phone: string
): Promise<RosterEntry> {
  const cleanPhone = phone.trim();
  if (!cleanPhone) {
    throw new ApiError("Validation", "Phone number is required.");
  }

  return withTransaction(["users", "roster", "audit"], (draft) => {
    requireRole(draft.users, adminId, ["admin"]);
    const counselor = draft.users.find(
      (u) => u.id === counselorId && u.role === "counselor"
    );
    if (!counselor) {
      throw new ApiError("NotFound", "Counselor account not found.");
    }
    const alreadyOnRoster = draft.roster.some(
      (r) => r.counselorId === counselorId
    );
    if (alreadyOnRoster) {
      throw new ApiError("Conflict", "Counselor is already on the roster.");
    }

    const nowIso = new Date().toISOString();
    const entry: RosterEntry = {
      id: makeId("roster"),
      counselorId: counselor.id,
      name: counselor.name,
      phone: cleanPhone,
      email: counselor.email,
      onDuty: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    draft.roster.push(entry);

    draft.audit.push({
      id: makeId("audit"),
      actorId: adminId,
      action: "roster_added",
      entityType: "roster",
      entityId: entry.id,
      at: nowIso,
    });

    return entry;
  }).then((entry) => {
    void pushServerAction("addCounselorToRoster", adminId, {
      rosterId: entry.id,
      counselorId: entry.counselorId,
      phone: entry.phone,
    }).catch((err) => console.warn("[dbSync] addCounselorToRoster failed:", err));
    return entry;
  });
}

export function formatPrivacyCount(count: number): string {
  return count < 5 ? "Fewer than 5" : String(count);
}

export async function getAdminSummary(adminId: string) {
  const users = await readCollection("users");
  requireRole(users, adminId, ["admin"]);
  const bookings = await readCollection("bookings");
  const resources = await readCollection("resources");
  const roster = await readCollection("roster");

  return {
    students: formatPrivacyCount(users.filter((u) => u.role === "student").length),
    counselors: formatPrivacyCount(users.filter((u) => u.role === "counselor").length),
    totalBookings: formatPrivacyCount(bookings.length),
    publishedResources: formatPrivacyCount(resources.filter((r) => r.published).length),
    onDutyCount: formatPrivacyCount(roster.filter((r) => r.onDuty).length),
  };
}

export async function listAuditEvents(
  adminId: string,
  limit = 50
): Promise<AuditEvent[]> {
  const users = await readCollection("users");
  requireRole(users, adminId, ["admin"]);
  const audit = await readCollection("audit");
  return [...audit]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

export async function resetDemoData(adminId: string): Promise<void> {
  const users = await readCollection("users");
  requireRole(users, adminId, ["admin"]);
  await pushServerAction("resetDemoData", adminId, {}).catch((err) =>
    console.warn("[dbSync] resetDemoData failed:", err)
  );
  await resetDemoStore();
}
