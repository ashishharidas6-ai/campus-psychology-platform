import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";
import {
  sql,
  ensureAdminSeeded,
  generateSalt,
  hashPassword,
  makeId,
} from "../../utils/db";

type ActionPayload = {
  action: string;
  actorId?: string;
  payload?: Record<string, unknown>;
};

async function requireDbUser(userId: string, roles?: string[]) {
  const rows = await sql`SELECT id, role, name, email FROM users WHERE id = ${userId} LIMIT 1`;
  if (rows.length === 0) {
    throw createError({ statusCode: 401, statusMessage: "Authentication required." });
  }
  const user = rows[0] as { id: string; role: string; name: string; email: string };
  if (roles && !roles.includes(user.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "You are not authorized to perform this action.",
    });
  }
  return user;
}

export default defineHandler(async (event) => {
  await ensureAdminSeeded();

  const body = await readBody<ActionPayload>(event);
  const action = body?.action;
  const actorId = (body?.actorId ?? "").trim();
  const p = body?.payload ?? {};
  const nowIso = new Date().toISOString();

  if (!action) {
    throw createError({ statusCode: 400, statusMessage: "action is required" });
  }

  switch (action) {
    // -----------------------------------------------------------------------
    // Admin: Invite Counselor (creates user + roster + audit)
    // -----------------------------------------------------------------------
    case "inviteCounselor": {
      await requireDbUser(actorId, ["admin"]);
      const name = String(p.name ?? "").trim();
      const email = String(p.email ?? "").trim().toLowerCase();
      const initialPassword = String(p.initialPassword ?? "");
      const phone = String(p.phone ?? "").trim();

      if (!name || !email) {
        throw createError({ statusCode: 400, statusMessage: "Name and email are required." });
      }
      if (initialPassword.length < 8) {
        throw createError({
          statusCode: 400,
          statusMessage: "Initial password must be at least 8 characters.",
        });
      }

      const existing = await sql`SELECT id FROM users WHERE lower(email) = ${email} LIMIT 1`;
      if (existing.length > 0) {
        throw createError({ statusCode: 409, statusMessage: "A user with this email already exists." });
      }

      const userId = String(p.id ?? "").trim() || makeId("counselor");
      const rosterId = String(p.rosterId ?? "").trim() || makeId("roster");
      const salt = generateSalt();
      const passwordHash = await hashPassword(initialPassword, salt);

      await sql`
        INSERT INTO users (
          id, role, name, email, department, password_hash, salt,
          must_change_password, failed_attempts, locked_until, created_at, updated_at
        )
        VALUES (
          ${userId}, 'counselor', ${name}, ${email}, 'Counseling Services',
          ${passwordHash}, ${salt}, false, 0, NULL, ${nowIso}, ${nowIso}
        )
      `;

      await sql`
        INSERT INTO roster (id, counselor_id, name, phone, email, department, on_duty, created_at, updated_at)
        VALUES (${rosterId}, ${userId}, ${name}, ${phone}, ${email}, 'Counseling Services', false, ${nowIso}, ${nowIso})
        ON CONFLICT (id) DO NOTHING
      `;

      await sql`
        INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
        VALUES (${makeId("audit")}, ${actorId}, 'counselor_invited', 'user', ${userId}, ${nowIso})
      `;

      return { ok: true, id: userId, rosterId };
    }

    // -----------------------------------------------------------------------
    // Counselor: Availability slots
    // -----------------------------------------------------------------------
    case "openSlots": {
      const counselor = await requireDbUser(actorId, ["counselor"]);
      const slots = Array.isArray(p.slots) ? (p.slots as Array<Record<string, unknown>>) : [];
      for (const s of slots) {
        const startsAt = String(s.startsAt ?? "");
        const endsAt = String(s.endsAt ?? "");
        if (!startsAt || !endsAt) continue;

        const existing = await sql`
          SELECT id, status FROM slots
          WHERE counselor_id = ${counselor.id} AND starts_at = ${startsAt}::timestamptz
          LIMIT 1
        `;
        if (existing.length > 0) {
          if (existing[0].status === "closed") {
            await sql`
              UPDATE slots SET status = 'open', updated_at = ${nowIso}
              WHERE id = ${String(existing[0].id)}
            `;
          }
        } else {
          const slotId = String(s.id ?? "").trim() || makeId("slot");
          await sql`
            INSERT INTO slots (id, counselor_id, counselor_name, starts_at, ends_at, status, created_at, updated_at)
            VALUES (${slotId}, ${counselor.id}, ${counselor.name}, ${startsAt}, ${endsAt}, 'open', ${nowIso}, ${nowIso})
            ON CONFLICT (id) DO NOTHING
          `;
        }
      }
      return { ok: true };
    }

    case "closeSlot": {
      const counselor = await requireDbUser(actorId, ["counselor"]);
      const slotId = String(p.slotId ?? "");
      const rows = await sql`SELECT * FROM slots WHERE id = ${slotId} LIMIT 1`;
      if (rows.length === 0) {
        throw createError({ statusCode: 404, statusMessage: "Slot not found." });
      }
      if (String(rows[0].counselor_id) !== counselor.id) {
        throw createError({ statusCode: 403, statusMessage: "You can only close your own slots." });
      }
      if (String(rows[0].status) === "booked") {
        throw createError({ statusCode: 409, statusMessage: "Cannot close a booked slot." });
      }
      await sql`
        UPDATE slots SET status = 'closed', updated_at = ${nowIso} WHERE id = ${slotId}
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Bookings: Request, Approve, Decline, Cancel
    // -----------------------------------------------------------------------
    case "requestBooking": {
      const student = await requireDbUser(actorId, ["student"]);
      const slotId = String(p.slotId ?? "");
      const note = p.note ? String(p.note).trim() : null;

      const slotRows = await sql`SELECT * FROM slots WHERE id = ${slotId} LIMIT 1`;
      if (slotRows.length === 0) {
        throw createError({ statusCode: 404, statusMessage: "Slot not found." });
      }
      const slot = slotRows[0] as Record<string, unknown>;
      if (String(slot.status) !== "open") {
        throw createError({ statusCode: 409, statusMessage: "This slot is no longer available." });
      }

      const duplicate = await sql`
        SELECT id FROM bookings
        WHERE slot_id = ${slotId} AND student_id = ${student.id} AND status IN ('requested', 'approved')
        LIMIT 1
      `;
      if (duplicate.length > 0) {
        throw createError({
          statusCode: 409,
          statusMessage: "You have already requested this slot.",
        });
      }

      const bookingId = String(p.id ?? "").trim() || makeId("bk");
      const counselorId = String(slot.counselor_id);
      const counselorName = String(slot.counselor_name);
      const startsAt = slot.starts_at instanceof Date ? slot.starts_at.toISOString() : String(slot.starts_at);
      const endsAt = slot.ends_at instanceof Date ? slot.ends_at.toISOString() : String(slot.ends_at);

      await sql`
        INSERT INTO bookings (
          id, slot_id, student_id, student_name, counselor_id, counselor_name,
          starts_at, ends_at, status, request_note, created_at, updated_at
        )
        VALUES (
          ${bookingId}, ${slotId}, ${student.id}, ${student.name}, ${counselorId}, ${counselorName},
          ${startsAt}, ${endsAt}, 'requested', ${note}, ${nowIso}, ${nowIso}
        )
        ON CONFLICT (id) DO NOTHING
      `;

      await sql`
        INSERT INTO notifications (id, user_id, type, message, booking_id, read_at, created_at)
        VALUES (
          ${makeId("notif")}, ${counselorId}, 'booking_requested',
          ${`${student.name} requested a counseling slot.`}, ${bookingId}, NULL, ${nowIso}
        )
      `;
      await sql`
        INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
        VALUES (${makeId("audit")}, ${student.id}, 'booking_requested', 'booking', ${bookingId}, ${nowIso})
      `;
      return { ok: true, id: bookingId };
    }

    case "approveBooking": {
      const counselor = await requireDbUser(actorId, ["counselor"]);
      const bookingId = String(p.bookingId ?? "");
      const bkRows = await sql`SELECT * FROM bookings WHERE id = ${bookingId} LIMIT 1`;
      if (bkRows.length === 0) {
        throw createError({ statusCode: 404, statusMessage: "Booking not found." });
      }
      const bk = bkRows[0] as Record<string, unknown>;
      if (String(bk.counselor_id) !== counselor.id) {
        throw createError({ statusCode: 403, statusMessage: "Not authorized for this booking." });
      }
      if (String(bk.status) !== "requested") {
        throw createError({ statusCode: 409, statusMessage: "Booking is no longer pending." });
      }

      const slotId = String(bk.slot_id);
      const studentId = String(bk.student_id);
      const studentName = String(bk.student_name);

      // Update approved booking & lock the slot
      await sql`
        UPDATE bookings
        SET status = 'approved', decided_at = ${nowIso}, updated_at = ${nowIso}
        WHERE id = ${bookingId}
      `;
      await sql`
        UPDATE slots SET status = 'booked', updated_at = ${nowIso} WHERE id = ${slotId}
      `;

      // Decline competing requests for the same slot
      const competing = await sql`
        UPDATE bookings
        SET status = 'declined',
            decline_reason = 'Slot was booked by another student',
            decided_at = ${nowIso},
            updated_at = ${nowIso}
        WHERE slot_id = ${slotId} AND id <> ${bookingId} AND status = 'requested'
        RETURNING id, student_id
      `;
      for (const comp of competing) {
        await sql`
          INSERT INTO notifications (id, user_id, type, message, booking_id, read_at, created_at)
          VALUES (
            ${makeId("notif")}, ${String(comp.student_id)}, 'booking_declined',
            'A slot you requested was booked by another student.', ${String(comp.id)}, NULL, ${nowIso}
          )
        `;
      }

      // Notify approved student
      await sql`
        INSERT INTO notifications (id, user_id, type, message, booking_id, read_at, created_at)
        VALUES (
          ${makeId("notif")}, ${studentId}, 'booking_approved',
          ${`Your counseling request with ${counselor.name} was approved.`}, ${bookingId}, NULL, ${nowIso}
        )
      `;

      // Ensure conversation exists between student and counselor
      const existingConv = await sql`
        SELECT id FROM conversations
        WHERE student_id = ${studentId} AND counselor_id = ${counselor.id}
        LIMIT 1
      `;
      if (existingConv.length === 0) {
        const participants = JSON.stringify([
          { userId: studentId, lastReadAt: nowIso },
          { userId: counselor.id, lastReadAt: nowIso },
        ]);
        await sql`
          INSERT INTO conversations (id, student_id, student_name, counselor_id, counselor_name, participants, created_at, updated_at)
          VALUES (${makeId("conv")}, ${studentId}, ${studentName}, ${counselor.id}, ${counselor.name}, ${participants}::jsonb, ${nowIso}, ${nowIso})
        `;
      }

      await sql`
        INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
        VALUES (${makeId("audit")}, ${counselor.id}, 'booking_approved', 'booking', ${bookingId}, ${nowIso})
      `;
      return { ok: true };
    }

    case "declineBooking": {
      const counselor = await requireDbUser(actorId, ["counselor"]);
      const bookingId = String(p.bookingId ?? "");
      const reason = p.reason ? String(p.reason).trim() : null;
      const bkRows = await sql`SELECT * FROM bookings WHERE id = ${bookingId} LIMIT 1`;
      if (bkRows.length === 0) {
        throw createError({ statusCode: 404, statusMessage: "Booking not found." });
      }
      const bk = bkRows[0] as Record<string, unknown>;
      if (String(bk.counselor_id) !== counselor.id) {
        throw createError({ statusCode: 403, statusMessage: "Not authorized for this booking." });
      }

      await sql`
        UPDATE bookings
        SET status = 'declined', decline_reason = ${reason}, decided_at = ${nowIso}, updated_at = ${nowIso}
        WHERE id = ${bookingId}
      `;
      await sql`
        INSERT INTO notifications (id, user_id, type, message, booking_id, read_at, created_at)
        VALUES (
          ${makeId("notif")}, ${String(bk.student_id)}, 'booking_declined',
          ${`Your counseling request with ${counselor.name} was declined.`}, ${bookingId}, NULL, ${nowIso}
        )
      `;
      await sql`
        INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
        VALUES (${makeId("audit")}, ${counselor.id}, 'booking_declined', 'booking', ${bookingId}, ${nowIso})
      `;
      return { ok: true };
    }

    case "cancelBooking": {
      const actor = await requireDbUser(actorId);
      const bookingId = String(p.bookingId ?? "");
      const bkRows = await sql`SELECT * FROM bookings WHERE id = ${bookingId} LIMIT 1`;
      if (bkRows.length === 0) {
        throw createError({ statusCode: 404, statusMessage: "Booking not found." });
      }
      const bk = bkRows[0] as Record<string, unknown>;
      const studentId = String(bk.student_id);
      const counselorId = String(bk.counselor_id);
      if (actor.id !== studentId && actor.id !== counselorId && actor.role !== "admin") {
        throw createError({ statusCode: 403, statusMessage: "Not authorized to cancel this booking." });
      }

      const wasApproved = String(bk.status) === "approved";
      await sql`
        UPDATE bookings SET status = 'cancelled', updated_at = ${nowIso} WHERE id = ${bookingId}
      `;
      if (wasApproved) {
        await sql`
          UPDATE slots SET status = 'open', updated_at = ${nowIso} WHERE id = ${String(bk.slot_id)}
        `;
      }
      const notifyUserId = actor.id === studentId ? counselorId : studentId;
      await sql`
        INSERT INTO notifications (id, user_id, type, message, booking_id, read_at, created_at)
        VALUES (
          ${makeId("notif")}, ${notifyUserId}, 'booking_cancelled',
          ${`A counseling appointment was cancelled by ${actor.name}.`}, ${bookingId}, NULL, ${nowIso}
        )
      `;
      await sql`
        INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
        VALUES (${makeId("audit")}, ${actor.id}, 'booking_cancelled', 'booking', ${bookingId}, ${nowIso})
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Messaging: Conversations & Messages
    // -----------------------------------------------------------------------
    case "createConversation": {
      const student = await requireDbUser(actorId, ["student"]);
      const counselorId = String(p.counselorId ?? "");
      const counselor = await requireDbUser(counselorId, ["counselor"]);

      const existing = await sql`
        SELECT id FROM conversations
        WHERE student_id = ${student.id} AND counselor_id = ${counselor.id}
        LIMIT 1
      `;
      if (existing.length > 0) {
        return { ok: true, id: String(existing[0].id) };
      }

      const convId = String(p.id ?? "").trim() || makeId("conv");
      const participants = JSON.stringify([
        { userId: student.id, lastReadAt: nowIso },
        { userId: counselor.id, lastReadAt: null },
      ]);
      await sql`
        INSERT INTO conversations (id, student_id, student_name, counselor_id, counselor_name, participants, created_at, updated_at)
        VALUES (${convId}, ${student.id}, ${student.name}, ${counselor.id}, ${counselor.name}, ${participants}::jsonb, ${nowIso}, ${nowIso})
      `;
      return { ok: true, id: convId };
    }

    case "sendMessage": {
      const sender = await requireDbUser(actorId);
      const conversationId = String(p.conversationId ?? "");
      const msgBody = String(p.body ?? "").trim();
      if (!msgBody) {
        throw createError({ statusCode: 400, statusMessage: "Message cannot be empty." });
      }
      const convRows = await sql`SELECT * FROM conversations WHERE id = ${conversationId} LIMIT 1`;
      if (convRows.length === 0) {
        throw createError({ statusCode: 404, statusMessage: "Conversation not found." });
      }
      const conv = convRows[0] as Record<string, unknown>;
      const studentId = String(conv.student_id);
      const counselorId = String(conv.counselor_id);
      if (sender.id !== studentId && sender.id !== counselorId) {
        throw createError({ statusCode: 403, statusMessage: "Not a participant in this conversation." });
      }

      const msgId = String(p.id ?? "").trim() || makeId("msg");
      await sql`
        INSERT INTO messages (id, conversation_id, sender_id, sender_name, body, sent_at)
        VALUES (${msgId}, ${conversationId}, ${sender.id}, ${sender.name}, ${msgBody}, ${nowIso})
        ON CONFLICT (id) DO NOTHING
      `;
      await sql`
        UPDATE conversations SET updated_at = ${nowIso} WHERE id = ${conversationId}
      `;
      const recipientId = sender.id === studentId ? counselorId : studentId;
      await sql`
        INSERT INTO notifications (id, user_id, type, message, read_at, created_at)
        VALUES (
          ${makeId("notif")}, ${recipientId}, 'new_message',
          ${`New message from ${sender.name}.`}, NULL, ${nowIso}
        )
      `;
      return { ok: true, id: msgId };
    }

    case "markRead": {
      const user = await requireDbUser(actorId);
      const conversationId = String(p.conversationId ?? "");
      const convRows = await sql`SELECT participants FROM conversations WHERE id = ${conversationId} LIMIT 1`;
      if (convRows.length === 0) return { ok: true };
      const participants = Array.isArray(convRows[0].participants)
        ? (convRows[0].participants as Array<{ userId: string; lastReadAt: string | null }>)
        : [];
      const updated = participants.map((part) =>
        part.userId === user.id ? { ...part, lastReadAt: nowIso } : part
      );
      await sql`
        UPDATE conversations SET participants = ${JSON.stringify(updated)}::jsonb WHERE id = ${conversationId}
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Notifications
    // -----------------------------------------------------------------------
    case "markNotificationRead": {
      const notificationId = String(p.notificationId ?? "");
      await sql`
        UPDATE notifications SET read_at = ${nowIso}
        WHERE id = ${notificationId} AND user_id = ${actorId}
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Session Records
    // -----------------------------------------------------------------------
    case "createOrUpdateSessionRecord": {
      const counselor = await requireDbUser(actorId, ["counselor"]);
      const rec = (p.record ?? {}) as Record<string, unknown>;
      const recId = String(rec.id ?? "").trim() || makeId("rec");
      await sql`
        INSERT INTO session_records (
          id, booking_id, counselor_id, student_id, student_ref,
          notes, action_plan, follow_up_date, created_at, updated_at, deleted_at
        )
        VALUES (
          ${recId}, ${String(rec.bookingId ?? "")}, ${counselor.id},
          ${String(rec.studentId ?? "")}, ${String(rec.studentRef ?? "")},
          ${String(rec.notes ?? "")}, ${String(rec.actionPlan ?? "")},
          ${rec.followUpDate ? String(rec.followUpDate) : null},
          ${nowIso}, ${nowIso}, NULL
        )
        ON CONFLICT (id) DO UPDATE SET
          notes = EXCLUDED.notes,
          action_plan = EXCLUDED.action_plan,
          follow_up_date = EXCLUDED.follow_up_date,
          updated_at = EXCLUDED.updated_at
      `;
      return { ok: true, id: recId };
    }

    case "deleteSessionRecord": {
      await requireDbUser(actorId, ["counselor"]);
      const recordId = String(p.recordId ?? "");
      await sql`
        UPDATE session_records SET deleted_at = ${nowIso}, updated_at = ${nowIso}
        WHERE id = ${recordId}
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Documents
    // -----------------------------------------------------------------------
    case "uploadDocument": {
      const doc = (p.doc ?? {}) as Record<string, unknown>;
      const docId = String(doc.id ?? "").trim() || makeId("doc");
      await sql`
        INSERT INTO documents (
          id, uploaded_by_id, student_ref, doc_type, file_name,
          extracted, status, file_ref_id, file_url, created_at, updated_at
        )
        VALUES (
          ${docId}, ${String(doc.uploadedById ?? actorId)}, ${String(doc.studentRef ?? "")},
          ${String(doc.docType ?? "")}, ${String(doc.fileName ?? "")},
          ${JSON.stringify(doc.extracted ?? {})}::jsonb, 'uploaded',
          ${String(doc.fileRefId ?? "")}, ${doc.fileUrl ? String(doc.fileUrl) : null},
          ${nowIso}, ${nowIso}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      return { ok: true, id: docId };
    }

    case "reviewDocument": {
      const reviewer = await requireDbUser(actorId, ["counselor", "admin"]);
      const docId = String(p.docId ?? "");
      const status = String(p.status ?? "");
      const reason = p.reason ? String(p.reason).trim() : null;
      await sql`
        UPDATE documents
        SET status = ${status}, reviewer_id = ${reviewer.id}, reject_reason = ${reason}, updated_at = ${nowIso}
        WHERE id = ${docId}
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Resources
    // -----------------------------------------------------------------------
    case "setResourcePublished": {
      await requireDbUser(actorId, ["admin"]);
      const resourceId = String(p.resourceId ?? "");
      const published = Boolean(p.published);
      await sql`
        UPDATE resources SET published = ${published}, updated_at = ${nowIso}
        WHERE id = ${resourceId}
      `;
      return { ok: true };
    }

    // -----------------------------------------------------------------------
    // Roster
    // -----------------------------------------------------------------------
    case "setRosterEntry": {
      await requireDbUser(actorId, ["admin"]);
      const rosterId = String(p.rosterId ?? "");
      const onDuty = Boolean(p.onDuty);
      await sql`
        UPDATE roster SET on_duty = ${onDuty}, updated_at = ${nowIso} WHERE id = ${rosterId}
      `;
      return { ok: true };
    }

    case "updateRosterPhone": {
      await requireDbUser(actorId, ["admin"]);
      const rosterId = String(p.rosterId ?? "");
      const phone = String(p.phone ?? "").trim();
      await sql`
        UPDATE roster SET phone = ${phone}, updated_at = ${nowIso} WHERE id = ${rosterId}
      `;
      return { ok: true };
    }

    case "removeRosterEntry": {
      await requireDbUser(actorId, ["admin"]);
      const rosterId = String(p.rosterId ?? "");
      await sql`DELETE FROM roster WHERE id = ${rosterId}`;
      return { ok: true };
    }

    case "addCounselorToRoster": {
      await requireDbUser(actorId, ["admin"]);
      const counselorId = String(p.counselorId ?? "");
      const phone = String(p.phone ?? "").trim();
      const counselor = await requireDbUser(counselorId, ["counselor"]);
      const rosterId = String(p.rosterId ?? "").trim() || makeId("roster");
      await sql`
        INSERT INTO roster (id, counselor_id, name, phone, email, department, on_duty, created_at, updated_at)
        VALUES (${rosterId}, ${counselor.id}, ${counselor.name}, ${phone}, ${counselor.email}, 'Counseling Services', false, ${nowIso}, ${nowIso})
        ON CONFLICT (id) DO NOTHING
      `;
      return { ok: true, id: rosterId };
    }

    // -----------------------------------------------------------------------
    // Reset demo data (preserves permanent admin)
    // -----------------------------------------------------------------------
    case "resetDemoData": {
      await requireDbUser(actorId, ["admin"]);
      await Promise.all([
        sql`DELETE FROM messages`,
        sql`DELETE FROM conversations`,
        sql`DELETE FROM notifications`,
        sql`DELETE FROM session_records`,
        sql`DELETE FROM bookings`,
        sql`DELETE FROM slots`,
        sql`DELETE FROM documents`,
        sql`DELETE FROM roster`,
        sql`DELETE FROM audit`,
        sql`DELETE FROM users WHERE role <> 'admin'`,
      ]);
      return { ok: true };
    }

    default:
      throw createError({ statusCode: 400, statusMessage: `Unknown action: ${action}` });
  }
});
