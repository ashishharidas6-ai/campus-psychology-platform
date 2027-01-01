import { beforeEach, describe, expect, it } from "vitest";
import {
  approveBooking,
  cancelBooking,
  checkUpcomingSessionReminders,
  closeSlot,
  listBookingsFor,
  listConversations,
  listNotifications,
  requestBooking,
} from "@/lib/api";
import { readCollection, resetDemoStore, withTransaction } from "@/lib/store";

async function seedBookingFixtures() {
  const nowIso = new Date().toISOString();
  const tomorrowStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const tomorrowEnd = new Date(Date.now() + 24 * 60 * 60 * 1000 + 45 * 60 * 1000).toISOString();
  const slot1Start = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
  const slot1End = new Date(Date.now() + 26 * 60 * 60 * 1000 + 45 * 60 * 1000).toISOString();
  const slot3Start = new Date(Date.now() + 28 * 60 * 60 * 1000).toISOString();
  const slot3End = new Date(Date.now() + 28 * 60 * 60 * 1000 + 45 * 60 * 1000).toISOString();

  await withTransaction(["users", "slots", "bookings"], (draft) => {
    draft.users.push(
      {
        id: "user-1",
        role: "student",
        name: "Student Sample A",
        email: "student-a@tkmce.ac.in",
        passwordHash: "hash",
        salt: "salt",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "user-5",
        role: "student",
        name: "Student Sample B",
        email: "student-b@tkmce.ac.in",
        passwordHash: "hash",
        salt: "salt",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "user-2",
        role: "counselor",
        name: "Dr. Sarah Johnson",
        email: "counselor@tkmce.ac.in",
        passwordHash: "hash",
        salt: "salt",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
    );

    draft.slots.push(
      {
        id: "slot-1",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: slot1Start,
        endsAt: slot1End,
        status: "open",
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "slot-2",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: tomorrowStart,
        endsAt: tomorrowEnd,
        status: "booked",
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "slot-3",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: slot3Start,
        endsAt: slot3End,
        status: "open",
        createdAt: nowIso,
        updatedAt: nowIso,
      }
    );

    draft.bookings.push(
      {
        id: "booking-1",
        slotId: "slot-2",
        studentId: "user-1",
        studentName: "Student Sample A",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: tomorrowStart,
        endsAt: tomorrowEnd,
        status: "approved",
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "booking-2",
        slotId: "slot-3",
        studentId: "user-5",
        studentName: "Student Sample B",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: slot3Start,
        endsAt: slot3End,
        status: "requested",
        createdAt: nowIso,
        updatedAt: nowIso,
      }
    );
  });
}

describe("booking contention, cancellation, expiry, and slot closing", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
    await seedBookingFixtures();
  });

  it("atomically approves one request and declines competing requests with slot_taken", async () => {
    const req1 = await requestBooking("user-1", "slot-1", "First student request");
    const req2 = await requestBooking("user-5", "slot-1", "Second student request");

    const approved = await approveBooking("user-2", req1.id);
    expect(approved.status).toBe("approved");

    const slots = await readCollection("slots");
    const slot1 = slots.find((s) => s.id === "slot-1");
    expect(slot1?.status).toBe("booked");

    const bookings = await readCollection("bookings");
    const losing = bookings.find((b) => b.id === req2.id);
    expect(losing?.status).toBe("declined");
    expect(losing?.declineReason).toBe("slot_taken");

    const notifs1 = await listNotifications("user-1");
    const notifs5 = await listNotifications("user-5");
    expect(notifs1.some((n) => n.bookingId === req1.id && n.type === "booking_approved")).toBe(true);
    expect(notifs5.some((n) => n.bookingId === req2.id && n.type === "booking_declined")).toBe(true);

    await expect(approveBooking("user-2", req2.id)).rejects.toMatchObject({
      code: "Conflict",
    });

    const convs = await listConversations("user-1");
    expect(convs.some((c) => c.counselorId === "user-2")).toBe(true);
  });

  it("enforces 2-hour student cancellation cutoff and reopens slot on valid cancellation", async () => {
    const cancelled = await cancelBooking("user-1", "booking-1");
    expect(cancelled.status).toBe("cancelled");

    const slots = await readCollection("slots");
    expect(slots.find((s) => s.id === "slot-2")?.status).toBe("open");

    const soonStart = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const soonEnd = new Date(Date.now() + 75 * 60 * 1000).toISOString();
    await withTransaction(["slots", "bookings"], (draft) => {
      draft.slots.push({
        id: "slot-soon",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: soonStart,
        endsAt: soonEnd,
        status: "booked",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      draft.bookings.push({
        id: "booking-soon",
        slotId: "slot-soon",
        studentId: "user-1",
        studentName: "Student Sample A",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: soonStart,
        endsAt: soonEnd,
        status: "approved",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    await expect(cancelBooking("user-1", "booking-soon")).rejects.toMatchObject({
      code: "Validation",
    });

    const counselorCancelled = await cancelBooking("user-2", "booking-soon");
    expect(counselorCancelled.status).toBe("cancelled");
  });

  it("automatically expires past requested bookings on listBookingsFor", async () => {
    const pastStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const pastEnd = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    await withTransaction(["bookings"], (draft) => {
      draft.bookings.push({
        id: "booking-past",
        slotId: "slot-past",
        studentId: "user-1",
        studentName: "Student Sample A",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: pastStart,
        endsAt: pastEnd,
        status: "requested",
        createdAt: pastStart,
        updatedAt: pastStart,
      });
    });

    const bookings = await listBookingsFor("user-1");
    const expired = bookings.find((b) => b.id === "booking-past");
    expect(expired?.status).toBe("declined");
    expect(expired?.declineReason).toBe("expired");
  });

  it("declines pending requests with slot_closed when counselor closes a slot", async () => {
    const closed = await closeSlot("user-2", "slot-3");
    expect(closed.status).toBe("closed");

    const bookings = await readCollection("bookings");
    const b2 = bookings.find((b) => b.id === "booking-2");
    expect(b2?.status).toBe("declined");
    expect(b2?.declineReason).toBe("slot_closed");
  });

  it("sends a 1-hour session reminder once for approved bookings within 1 hour", async () => {
    const in50Mins = new Date(Date.now() + 50 * 60 * 1000).toISOString();
    const in95Mins = new Date(Date.now() + 95 * 60 * 1000).toISOString();
    const in2Hours = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const in3Hours = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();

    await withTransaction(["bookings"], (draft) => {
      draft.bookings.push(
        {
          id: "booking-1h-soon",
          slotId: "slot-1h-soon",
          studentId: "user-1",
          studentName: "Student Sample A",
          counselorId: "user-2",
          counselorName: "Dr. Sarah Johnson",
          startsAt: in50Mins,
          endsAt: in95Mins,
          status: "approved",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: "booking-2h-later",
          slotId: "slot-2h-later",
          studentId: "user-1",
          studentName: "Student Sample A",
          counselorId: "user-2",
          counselorName: "Dr. Sarah Johnson",
          startsAt: in2Hours,
          endsAt: in3Hours,
          status: "approved",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: "booking-1h-requested",
          slotId: "slot-1h-requested",
          studentId: "user-1",
          studentName: "Student Sample A",
          counselorId: "user-2",
          counselorName: "Dr. Sarah Johnson",
          startsAt: in50Mins,
          endsAt: in95Mins,
          status: "requested",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
      );
    });

    const created1 = await checkUpcomingSessionReminders("user-1");
    expect(created1).toHaveLength(1);
    expect(created1[0].type).toBe("session_reminder");
    expect(created1[0].bookingId).toBe("booking-1h-soon");
    expect(created1[0].message).toContain("Dr. Sarah Johnson");

    const created2 = await checkUpcomingSessionReminders("user-1");
    expect(created2).toHaveLength(0);

    const notifs = await listNotifications("user-1");
    const reminders = notifs.filter((n) => n.type === "session_reminder");
    expect(reminders).toHaveLength(1);
  });

  it("sends cancellation notifications to the other party when student or counselor cancels", async () => {
    await cancelBooking("user-1", "booking-1");
    const counselorNotifs = await listNotifications("user-2");
    expect(
      counselorNotifs.some(
        (n) => n.type === "booking_cancelled" && n.bookingId === "booking-1"
      )
    ).toBe(true);

    const soonStart = new Date(Date.now() + 45 * 60 * 1000).toISOString();
    const soonEnd = new Date(Date.now() + 90 * 60 * 1000).toISOString();
    await withTransaction(["bookings"], (draft) => {
      draft.bookings.push({
        id: "booking-counselor-cancel",
        slotId: "slot-cc",
        studentId: "user-1",
        studentName: "Student Sample A",
        counselorId: "user-2",
        counselorName: "Dr. Sarah Johnson",
        startsAt: soonStart,
        endsAt: soonEnd,
        status: "approved",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    await cancelBooking("user-2", "booking-counselor-cancel");
    const studentNotifs = await listNotifications("user-1");
    expect(
      studentNotifs.some(
        (n) =>
          n.type === "booking_cancelled" &&
          n.bookingId === "booking-counselor-cancel"
      )
    ).toBe(true);
  });
});
