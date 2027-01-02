import { describe, expect, it, beforeEach, vi } from "vitest";

const mockSql = vi.fn();

vi.mock("@/integrations/neon/client", () => ({
  neonSql: mockSql,
}));

import {
  syncUser,
  syncSlot,
  syncSlots,
  syncBooking,
  syncConversation,
  syncMessage,
  syncNotification,
  syncNotificationRead,
  syncSessionRecord,
  softDeleteSyncSessionRecord,
  syncDocument,
  syncResource,
  syncRosterEntry,
  syncMessageRead,
  syncUserPresence,
  syncMessageQueueItem,
  syncAuditEvent,
} from "@/lib/neonSync";

describe("neonSync mapper functions", () => {
  beforeEach(() => {
    mockSql.mockReset();
    mockSql.mockResolvedValue(undefined);
  });

  describe("syncUser", () => {
    it("maps PublicUser fields to Neon users table columns", async () => {
      const user = {
        id: "user-1",
        role: "student" as const,
        name: "Test Student",
        email: "student@test.ac.in",
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncUser(user);

      expect(mockSql).toHaveBeenCalledTimes(1);
      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "users"');
      expect(query).toContain('ON CONFLICT ("id")');
      expect(params[0]).toBe("user-1");
      expect(params[1]).toBe("student");
      expect(params[2]).toBe("Test Student");
      expect(params[3]).toBe("student@test.ac.in");
    });

    it("maps full User fields including firstname, lastname, year, semester, batch", async () => {
      const user = {
        id: "user-2",
        role: "student" as const,
        name: "Test Student",
        email: "student@test.ac.in",
        firstname: "Test",
        lastname: "Student",
        year: 2,
        semester: 3,
        batch: "CSE-A",
        registrationCompleted: true,
        avatarUrl: "https://example.com/avatar.png",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncUser(user);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('"firstname"');
      expect(query).toContain('"lastname"');
      expect(query).toContain('"year"');
      expect(query).toContain('"semester"');
      expect(query).toContain('"batch"');
      expect(query).toContain('"registration_completed"');
      expect(query).toContain('"avatar_url"');
      expect(query).toContain('"must_change_password"');
      expect(query).toContain('"failed_attempts"');
      expect(query).toContain('"locked_until"');
      expect(params).toContain("Test");
      expect(params).toContain("Student");
      expect(params).toContain(2);
      expect(params).toContain(3);
      expect(params).toContain("CSE-A");
      expect(params).toContain(true);
      expect(params).toContain("https://example.com/avatar.png");
    });

    it("uses null for missing optional fields", async () => {
      const user = {
        id: "user-3",
        role: "admin" as const,
        name: "Admin",
        email: "admin@test.ac.in",
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncUser(user);

      const [, ...params] = mockSql.mock.calls[0];
      expect(params[4]).toBeNull(); // department
      expect(params[5]).toBeNull(); // firstname
      expect(params[6]).toBeNull(); // lastname
    });
  });

  describe("syncSlot", () => {
    it("maps Slot fields to Neon slots table columns", async () => {
      const slot = {
        id: "slot-1",
        counselorId: "counselor-1",
        counselorName: "Dr. Sarah",
        startsAt: "2024-01-15T10:00:00Z",
        endsAt: "2024-01-15T11:00:00Z",
        status: "open" as const,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncSlot(slot);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "slots"');
      expect(query).toContain('"counselor_id"');
      expect(query).toContain('"counselor_name"');
      expect(query).toContain('"starts_at"');
      expect(query).toContain('"ends_at"');
      expect(query).toContain('"status"');
      expect(params[0]).toBe("slot-1");
      expect(params[1]).toBe("counselor-1");
      expect(params[2]).toBe("Dr. Sarah");
      expect(params[5]).toBe("open");
    });
  });

  describe("syncSlots", () => {
    it("syncs multiple slots with one SQL call each", async () => {
      const slots = [
        {
          id: "slot-1",
          counselorId: "c-1",
          counselorName: "Dr. A",
          startsAt: "2024-01-15T10:00:00Z",
          endsAt: "2024-01-15T11:00:00Z",
          status: "open" as const,
          createdAt: "2024-01-01T00:00:00Z",
          updatedAt: "2024-01-01T00:00:00Z",
        },
        {
          id: "slot-2",
          counselorId: "c-1",
          counselorName: "Dr. A",
          startsAt: "2024-01-15T11:00:00Z",
          endsAt: "2024-01-15T12:00:00Z",
          status: "booked" as const,
          createdAt: "2024-01-01T00:00:00Z",
          updatedAt: "2024-01-01T00:00:00Z",
        },
      ];

      await syncSlots(slots);

      expect(mockSql).toHaveBeenCalledTimes(2);
      mockSql.mock.calls.forEach(([query]) => {
        expect(query).toContain('INSERT INTO "slots"');
      });
    });
  });

  describe("syncBooking", () => {
    it("maps Booking fields including optional requestNote and declineReason", async () => {
      const booking = {
        id: "booking-1",
        slotId: "slot-1",
        studentId: "student-1",
        studentName: "Test Student",
        counselorId: "counselor-1",
        counselorName: "Dr. Sarah",
        startsAt: "2024-01-15T10:00:00Z",
        endsAt: "2024-01-15T11:00:00Z",
        status: "requested" as const,
        requestNote: "Feeling anxious about exams",
        declineReason: null,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
        decidedAt: null,
      };

      await syncBooking(booking);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "bookings"');
      expect(query).toContain('"request_note"');
      expect(query).toContain('"decline_reason"');
      expect(query).toContain('"decided_at"');
      expect(params).toContain("Feeling anxious about exams");
      expect(params).toContain(null);
    });

    it("maps approved booking with decidedAt", async () => {
      const booking = {
        id: "booking-2",
        slotId: "slot-1",
        studentId: "student-1",
        studentName: "Test Student",
        counselorId: "counselor-1",
        counselorName: "Dr. Sarah",
        startsAt: "2024-01-15T10:00:00Z",
        endsAt: "2024-01-15T11:00:00Z",
        status: "approved" as const,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-02T00:00:00Z",
        decidedAt: "2024-01-02T00:00:00Z",
      };

      await syncBooking(booking);

      const [, ...params] = mockSql.mock.calls[0];
      expect(params[12]).toBe("2024-01-02T00:00:00Z"); // decidedAt
    });
  });

  describe("syncConversation", () => {
    it("maps Conversation fields including participants array", async () => {
      const conversation = {
        id: "conv-1",
        studentId: "student-1",
        studentName: "Test Student",
        counselorId: "counselor-1",
        counselorName: "Dr. Sarah",
        participants: [
          { userId: "student-1", lastReadAt: null },
          { userId: "counselor-1", lastReadAt: "2024-01-01T00:00:00Z" },
        ],
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncConversation(conversation);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "conversations"');
      expect(query).toContain('"participants"');
      expect(params).toContain(conversation.participants);
    });
  });

  describe("syncMessage", () => {
    it("maps MessageItem fields to Neon messages table", async () => {
      const message = {
        id: "msg-1",
        conversationId: "conv-1",
        senderId: "student-1",
        senderName: "Test Student",
        body: "Hello, how are you?",
        sentAt: "2024-01-15T10:30:00Z",
      };

      await syncMessage(message);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "messages"');
      expect(query).toContain('"conversation_id"');
      expect(query).toContain('"sender_id"');
      expect(query).toContain('"sender_name"');
      expect(query).toContain('"body"');
      expect(query).toContain('"sent_at"');
      expect(params[0]).toBe("msg-1");
      expect(params[1]).toBe("conv-1");
      expect(params[2]).toBe("student-1");
      expect(params[3]).toBe("Test Student");
      expect(params[4]).toBe("Hello, how are you?");
      expect(params[5]).toBe("2024-01-15T10:30:00Z");
    });
  });

  describe("syncNotification", () => {
    it("maps NotificationItem with nullable bookingId and readAt", async () => {
      const notification = {
        id: "notif-1",
        userId: "user-1",
        type: "booking_approved" as const,
        message: "Your booking was approved!",
        bookingId: "booking-1",
        readAt: null,
        createdAt: "2024-01-15T10:00:00Z",
      };

      await syncNotification(notification);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "notifications"');
      expect(query).toContain('"booking_id"');
      expect(query).toContain('"read_at"');
      expect(params[4]).toBe("booking-1");
      expect(params[5]).toBeNull();
    });

    it("maps notification with readAt set and no bookingId", async () => {
      const notification = {
        id: "notif-2",
        userId: "user-1",
        type: "new_message" as const,
        message: "New message from Dr. Sarah",
        bookingId: undefined,
        readAt: "2024-01-15T11:00:00Z",
        createdAt: "2024-01-15T10:00:00Z",
      };

      await syncNotification(notification);

      const [, ...params] = mockSql.mock.calls[0];
      expect(params[4]).toBeNull();
      expect(params[5]).toBe("2024-01-15T11:00:00Z");
    });
  });

  describe("syncNotificationRead", () => {
    it("updates read_at for a notification", async () => {
      await syncNotificationRead("notif-1", "2024-01-15T11:00:00Z");

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('UPDATE "notifications"');
      expect(query).toContain("SET read_at = $1");
      expect(query).toContain("WHERE id = $2");
      expect(params[0]).toBe("2024-01-15T11:00:00Z");
      expect(params[1]).toBe("notif-1");
    });
  });

  describe("syncSessionRecord", () => {
    it("maps SessionRecordItem fields including nullable followUpDate and deletedAt", async () => {
      const record = {
        id: "sr-1",
        bookingId: "booking-1",
        counselorId: "counselor-1",
        studentId: "student-1",
        studentRef: "STU001",
        notes: "Student doing well",
        actionPlan: "Continue weekly sessions",
        followUpDate: "2024-02-01",
        createdAt: "2024-01-15T10:00:00Z",
        updatedAt: "2024-01-15T10:00:00Z",
        deletedAt: null,
      };

      await syncSessionRecord(record);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "session_records"');
      expect(query).toContain('"student_ref"');
      expect(query).toContain('"action_plan"');
      expect(query).toContain('"follow_up_date"');
      expect(query).toContain('"deleted_at"');
      expect(params[4]).toBe("STU001");
      expect(params[7]).toBe("2024-02-01");
      expect(params[10]).toBeNull();
    });
  });

  describe("softDeleteSyncSessionRecord", () => {
    it("soft deletes by setting deleted_at and updated_at", async () => {
      await softDeleteSyncSessionRecord("sr-1", "2024-01-20T00:00:00Z");

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('UPDATE "session_records"');
      expect(query).toContain("SET deleted_at = $1, updated_at = $1");
      expect(query).toContain("WHERE id = $2");
      expect(params[0]).toBe("2024-01-20T00:00:00Z");
      expect(params[1]).toBe("sr-1");
    });
  });

  describe("syncDocument", () => {
    it("maps DocumentItem fields including nullable fileUrl and reviewerId", async () => {
      const doc = {
        id: "doc-1",
        uploadedById: "student-1",
        studentRef: "STU001",
        docType: "Medical Certificate",
        fileName: "cert.pdf",
        extracted: { studentName: "Test Student", docType: "Medical Certificate" },
        status: "uploaded" as const,
        reviewerId: null,
        rejectReason: null,
        fileRefId: "ref-1",
        fileUrl: "https://example.com/files/cert.pdf",
        createdAt: "2024-01-15T10:00:00Z",
        updatedAt: "2024-01-15T10:00:00Z",
      };

      await syncDocument(doc);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "documents"');
      expect(query).toContain('"doc_type"');
      expect(query).toContain('"file_name"');
      expect(query).toContain('"extracted"');
      expect(query).toContain('"status"');
      expect(query).toContain('"reviewer_id"');
      expect(query).toContain('"reject_reason"');
      expect(query).toContain('"file_ref_id"');
      expect(query).toContain('"file_url"');
      expect(params[3]).toBe("Medical Certificate");
      expect(params[4]).toBe("cert.pdf");
      expect(params[5]).toEqual({ studentName: "Test Student", docType: "Medical Certificate" });
      expect(params[6]).toBe("uploaded");
    });
  });

  describe("syncResource", () => {
    it("maps Resource fields including nullable fileUrl", async () => {
      const resource = {
        id: "res-1",
        title: "Coping with Anxiety",
        category: "Anxiety & Stress",
        summary: "Tips for managing anxiety",
        body: "Full article content...",
        lastReviewedAt: "2024-01-01T00:00:00Z",
        published: true,
        downloads: 42,
        fileUrl: "https://example.com/resources/anxiety.pdf",
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncResource(resource);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "resources"');
      expect(query).toContain('"category"');
      expect(query).toContain('"last_reviewed_at"');
      expect(query).toContain('"published"');
      expect(query).toContain('"downloads"');
      expect(query).toContain('"file_url"');
      expect(params[1]).toBe("Coping with Anxiety");
      expect(params[2]).toBe("Anxiety & Stress");
      expect(params[6]).toBe(true);
      expect(params[7]).toBe(42);
    });
  });

  describe("syncRosterEntry", () => {
    it("maps RosterEntry fields including nullable email and department", async () => {
      const entry = {
        id: "roster-1",
        counselorId: "counselor-1",
        name: "Dr. Sarah Johnson",
        phone: "+91 98765 43210",
        email: "sarah@test.ac.in",
        department: "Psychology",
        onDuty: true,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
      };

      await syncRosterEntry(entry);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "roster"');
      expect(query).toContain('"counselor_id"');
      expect(query).toContain('"on_duty"');
      expect(params[0]).toBe("roster-1");
      expect(params[1]).toBe("counselor-1");
      expect(params[2]).toBe("Dr. Sarah Johnson");
      expect(params[3]).toBe("+91 98765 43210");
      expect(params[7]).toBe(true);
    });
  });

  describe("syncMessageRead", () => {
    it("upserts message read record with conflict on (message_id, user_id)", async () => {
      await syncMessageRead("msg-1", "user-1", "2024-01-15T10:31:00Z");

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "message_reads"');
      expect(query).toContain("ON CONFLICT (message_id, user_id)");
      expect(params[0]).toBe("msg-1:user-1");
      expect(params[1]).toBe("msg-1");
      expect(params[2]).toBe("user-1");
      expect(params[3]).toBe("2024-01-15T10:31:00Z");
    });
  });

  describe("syncUserPresence", () => {
    it("upserts user presence record", async () => {
      await syncUserPresence("user-1", "online", "2024-01-15T10:30:00Z", "2024-01-15T10:30:00Z");

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "user_presence"');
      expect(query).toContain("ON CONFLICT (user_id)");
      expect(params[0]).toBe("presence:user-1");
      expect(params[1]).toBe("user-1");
      expect(params[2]).toBe("online");
      expect(params[3]).toBe("2024-01-15T10:30:00Z");
      expect(params[4]).toBe("2024-01-15T10:30:00Z");
    });

    it("handles null lastSeenAt", async () => {
      await syncUserPresence("user-1", "offline", null, "2024-01-15T11:00:00Z");

      const [, ...params] = mockSql.mock.calls[0];
      expect(params[3]).toBeNull();
    });
  });

  describe("syncMessageQueueItem", () => {
    it("maps message queue item with synced flag", async () => {
      await syncMessageQueueItem("mq-1", "conv-1", "user-1", "Hello", "2024-01-15T10:30:00Z", false);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "message_queue"');
      expect(query).toContain('"synced"');
      expect(params[0]).toBe("mq-1");
      expect(params[1]).toBe("conv-1");
      expect(params[2]).toBe("user-1");
      expect(params[3]).toBe("Hello");
      expect(params[4]).toBe("2024-01-15T10:30:00Z");
      expect(params[5]).toBe(false);
    });
  });

  describe("syncAuditEvent", () => {
    it("maps AuditEvent fields including nullable actorId", async () => {
      const event = {
        id: "audit-1",
        actorId: "admin-1",
        action: "counselor_invited",
        entityType: "user",
        entityId: "counselor-1",
        at: "2024-01-15T10:00:00Z",
      };

      await syncAuditEvent(event);

      const [query, ...params] = mockSql.mock.calls[0];
      expect(query).toContain('INSERT INTO "audit"');
      expect(query).toContain('"actor_id"');
      expect(query).toContain('"entity_type"');
      expect(query).toContain('"entity_id"');
      expect(params[0]).toBe("audit-1");
      expect(params[1]).toBe("admin-1");
      expect(params[2]).toBe("counselor_invited");
      expect(params[3]).toBe("user");
      expect(params[4]).toBe("counselor-1");
    });

    it("handles null actorId", async () => {
      await syncAuditEvent({
        id: "audit-2",
        actorId: null,
        action: "system_event",
        entityType: "system",
        entityId: "sys-1",
        at: "2024-01-15T10:00:00Z",
      });

      const [, ...params] = mockSql.mock.calls[0];
      expect(params[1]).toBeNull();
    });
  });
});
