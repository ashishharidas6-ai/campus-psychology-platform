import { beforeEach, describe, expect, it } from "vitest";
import {
  cancelBooking,
  getMessages,
  listConversations,
  sendMessage,
} from "@/lib/api";
import { readCollection, resetDemoStore, withTransaction } from "@/lib/store";

async function seedMessagingFixtures() {
  const nowIso = new Date().toISOString();
  const tomorrowStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const tomorrowEnd = new Date(Date.now() + 24 * 60 * 60 * 1000 + 45 * 60 * 1000).toISOString();

  await withTransaction(["users", "slots", "bookings", "conversations"], (draft) => {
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

    draft.slots.push({
      id: "slot-2",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: tomorrowStart,
      endsAt: tomorrowEnd,
      status: "booked",
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    draft.bookings.push({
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
    });

    draft.conversations.push({
      id: "conv-1",
      studentId: "user-1",
      studentName: "Student Sample A",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      participants: [
        { userId: "user-1", lastReadAt: null },
        { userId: "user-2", lastReadAt: null },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });
}

describe("messaging without booking requirement", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
    await seedMessagingFixtures();
  });

  it("sendMessage succeeds without an approved or completed booking", async () => {
    await cancelBooking("user-1", "booking-1");

    const bookings = await readCollection("bookings");
    const booking = bookings.find((b) => b.id === "booking-1");
    expect(booking?.status).toBe("cancelled");

    const sent = await sendMessage("user-1", "conv-1", "Hello without a booking.");
    expect(sent.body).toBe("Hello without a booking.");
    expect(sent.senderId).toBe("user-1");
    expect(sent.conversationId).toBe("conv-1");

    const msgs = await getMessages("user-1", "conv-1");
    expect(msgs.some((m) => m.body === "Hello without a booking.")).toBe(true);
  });

  it("listConversations returns canSend: true regardless of booking status", async () => {
    let convs = await listConversations("user-1");
    expect(convs[0].canSend).toBe(true);

    await cancelBooking("user-1", "booking-1");
    convs = await listConversations("user-1");
    expect(convs[0].canSend).toBe(true);
    expect(convs[0].blockReason).toBeUndefined();
  });

  it("counselor can also send messages without an active booking", async () => {
    await cancelBooking("user-1", "booking-1");

    const sent = await sendMessage("user-2", "conv-1", "Counselor reaching out.");
    expect(sent.senderId).toBe("user-2");
    expect(sent.body).toBe("Counselor reaching out.");

    const convs = await listConversations("user-2");
    expect(convs[0].canSend).toBe(true);
  });
});
