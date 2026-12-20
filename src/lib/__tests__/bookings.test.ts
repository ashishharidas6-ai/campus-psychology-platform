import { beforeEach, describe, expect, it } from "vitest";
import {
  approveBooking,
  cancelBooking,
  closeSlot,
  listBookingsFor,
  listConversations,
  listNotifications,
  requestBooking,
} from "@/lib/api";
import { readCollection, resetDemoStore, withTransaction } from "@/lib/store";

describe("booking contention, cancellation, expiry, and slot closing", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("atomically approves one request and declines competing requests with slot_taken", async () => {
    // slot-1 is an open slot for counselor user-2 tomorrow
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

    // Notifications created for both students
    const notifs1 = await listNotifications("user-1");
    const notifs5 = await listNotifications("user-5");
    expect(notifs1.some((n) => n.bookingId === req1.id && n.type === "booking_approved")).toBe(true);
    expect(notifs5.some((n) => n.bookingId === req2.id && n.type === "booking_declined")).toBe(true);

    // Approving the losing request now throws Conflict
    await expect(approveBooking("user-2", req2.id)).rejects.toMatchObject({
      code: "Conflict",
    });

    // Conversation exists for winning student
    const convs = await listConversations("user-1");
    expect(convs.some((c) => c.counselorId === "user-2")).toBe(true);
  });

  it("enforces 2-hour student cancellation cutoff and reopens slot on valid cancellation", async () => {
    // booking-1 is approved for tomorrow at 11:00 IST (> 2h from now)
    const cancelled = await cancelBooking("user-1", "booking-1");
    expect(cancelled.status).toBe("cancelled");

    const slots = await readCollection("slots");
    expect(slots.find((s) => s.id === "slot-2")?.status).toBe("open");

    // Create a booking starting in 30 minutes and try student cancellation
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

    // Counselor can still cancel inside 2 hours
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
    // Seed has booking-2 as requested on slot-3
    const closed = await closeSlot("user-2", "slot-3");
    expect(closed.status).toBe("closed");

    const bookings = await readCollection("bookings");
    const b2 = bookings.find((b) => b.id === "booking-2");
    expect(b2?.status).toBe("declined");
    expect(b2?.declineReason).toBe("slot_closed");
  });
});
