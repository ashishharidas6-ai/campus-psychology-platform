import { beforeEach, describe, expect, it } from "vitest";
import {
  cancelBooking,
  getMessages,
  listConversations,
  listSessionRecords,
  markRead,
  saveSessionRecord,
  sendMessage,
  softDeleteSessionRecord,
} from "@/lib/api";
import { validatePdfSignature } from "@/lib/files";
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

describe("messaging, session records, and PDF signature validation", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
    await seedMessagingFixtures();
  });

  it("tracks unread counts, marks conversations read, and allows sends without an active booking", async () => {
    await sendMessage("user-2", "conv-1", "Hello, please review the pre-session checklist.");

    let studentConvs = await listConversations("user-1");
    expect(studentConvs[0].unreadCount).toBe(1);
    expect(studentConvs[0].canSend).toBe(true);

    await markRead("user-1", "conv-1");
    studentConvs = await listConversations("user-1");
    expect(studentConvs[0].unreadCount).toBe(0);

    const msgs = await getMessages("user-1", "conv-1");
    expect(msgs.some((m) => m.body.includes("pre-session checklist"))).toBe(true);

    await cancelBooking("user-1", "booking-1");

    studentConvs = await listConversations("user-1");
    expect(studentConvs[0].canSend).toBe(true);

    const newMsg = await sendMessage("user-1", "conv-1", "Are we still on?");
    expect(newMsg.body).toBe("Are we still on?");
  });

  it("creates 1 session record per booking, marks booking completed, and supports soft-delete with audit", async () => {
    const rec = await saveSessionRecord("user-2", "booking-1", {
      studentRef: "Student Sample A",
      notes: "Sample clinical note: discussed breathing exercises.",
      actionPlan: "Practice 4-4-4 breathing daily.",
      followUpDate: "2026-03-01",
    });

    expect(rec.bookingId).toBe("booking-1");
    expect(rec.deletedAt).toBeNull();

    const bookings = await readCollection("bookings");
    expect(bookings.find((b) => b.id === "booking-1")?.status).toBe("completed");

    let records = await listSessionRecords("user-2");
    expect(records).toHaveLength(1);

    await softDeleteSessionRecord("user-2", rec.id);
    records = await listSessionRecords("user-2");
    expect(records).toHaveLength(0);

    const audit = await readCollection("audit");
    expect(audit.some((a) => a.action === "session_record_created")).toBe(true);
    expect(audit.some((a) => a.action === "session_record_deleted")).toBe(true);
  });

  it("validates %PDF- magic bytes and rejects spoofed or empty PDFs", async () => {
    const validPdf = new File(["%PDF-1.4\n1 0 obj\n<<>>\nendobj\n"], "sample.pdf", {
      type: "application/pdf",
    });
    await expect(validatePdfSignature(validPdf)).resolves.toBeUndefined();

    const spoofedPdf = new File(["This is plain text disguised as PDF"], "fake.pdf", {
      type: "application/pdf",
    });
    await expect(validatePdfSignature(spoofedPdf)).rejects.toThrow("%PDF- signature");

    const emptyPdf = new File([], "empty.pdf", { type: "application/pdf" });
    await expect(validatePdfSignature(emptyPdf)).rejects.toThrow("File is empty");
  });
});
