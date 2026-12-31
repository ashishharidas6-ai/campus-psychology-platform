import { beforeEach, describe, expect, it } from "vitest";
import {
  cancelBooking,
  getMessages,
  listConversations,
  sendMessage,
} from "@/lib/api";
import { readCollection, resetDemoStore } from "@/lib/store";

describe("messaging without booking requirement", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("sendMessage succeeds without an approved or completed booking", async () => {
    // Cancel the only active booking between user-1 and user-2
    await cancelBooking("user-1", "booking-1");

    const bookings = await readCollection("bookings");
    const booking = bookings.find((b) => b.id === "booking-1");
    expect(booking?.status).toBe("cancelled");

    // Sending a message should still succeed
    const sent = await sendMessage("user-1", "conv-1", "Hello without a booking.");
    expect(sent.body).toBe("Hello without a booking.");
    expect(sent.senderId).toBe("user-1");
    expect(sent.conversationId).toBe("conv-1");

    const msgs = await getMessages("user-1", "conv-1");
    expect(msgs.some((m) => m.body === "Hello without a booking.")).toBe(true);
  });

  it("listConversations returns canSend: true regardless of booking status", async () => {
    // With an active booking
    let convs = await listConversations("user-1");
    expect(convs[0].canSend).toBe(true);

    // After cancelling the booking, canSend remains true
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
