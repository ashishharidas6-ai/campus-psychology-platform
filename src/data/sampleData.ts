import { generateSalt, hashPassword } from "@/lib/crypto";

export type UserRole = "student" | "counselor" | "admin";

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  department?: string;
  firstname?: string;
  lastname?: string;
  year?: number;
  semester?: number;
  batch?: string;
  registrationCompleted?: boolean;
  avatarUrl?: string;
  passwordHash: string;
  salt: string;
  mustChangePassword: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<User, "passwordHash" | "salt">;

export type SlotStatus = "open" | "booked" | "closed";

export interface Slot {
  id: string;
  counselorId: string;
  counselorName: string;
  startsAt: string;
  endsAt: string;
  status: SlotStatus;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = "requested" | "approved" | "declined" | "cancelled" | "completed";

export interface Booking {
  id: string;
  slotId: string;
  studentId: string;
  studentName: string;
  counselorId: string;
  counselorName: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  requestNote?: string;
  declineReason?: string;
  createdAt: string;
  updatedAt: string;
  decidedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: "booking_approved" | "booking_declined" | "booking_cancelled" | "booking_requested" | "document_reviewed" | "session_reminder" | "new_message";
  message: string;
  bookingId?: string;
  readAt: string | null;
  createdAt: string;
}

export interface ConversationParticipant {
  userId: string;
  lastReadAt: string | null;
}

export interface Conversation {
  id: string;
  studentId: string;
  studentName: string;
  counselorId: string;
  counselorName: string;
  participants: ConversationParticipant[];
  createdAt: string;
  updatedAt: string;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  sentAt: string;
}

export interface SessionRecordItem {
  id: string;
  bookingId: string;
  counselorId: string;
  studentId: string;
  studentRef: string;
  notes: string;
  actionPlan: string;
  followUpDate?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type DocumentStatus = "uploaded" | "verified" | "rejected";

export interface DocumentItem {
  id: string;
  uploadedById: string;
  studentRef: string;
  docType: string;
  fileName: string;
  extracted: {
    studentName?: string;
    studentId?: string;
    docType?: string;
    issueDate?: string;
    notes?: string;
  };
  status: DocumentStatus;
  reviewerId?: string;
  rejectReason?: string;
  fileRefId: string;
  fileUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Resource {
  id: string;
  title: string;
  category: "Anxiety & Stress" | "Sleep Hygiene" | "Academic Pressure" | "Mindfulness";
  summary: string;
  body: string;
  lastReviewedAt: string;
  published: boolean;
  downloads: number;
  fileUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RosterEntry {
  id: string;
  counselorId: string;
  name: string;
  phone: string;
  onDuty: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  at: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  description: string;
  available: string;
}

export const emergencyContacts: EmergencyContact[] = [
  {
    id: "ec-1",
    name: "Campus Security & Emergency Desk",
    phone: "+91 (555) 0199",
    description: "24/7 on-campus immediate response and security patrol.",
    available: "24/7 Available",
  },
  {
    id: "ec-2",
    name: "National Crisis Helpline (Vandrevala Foundation)",
    phone: "+91 9999 666 555",
    description: "Professional mental health crisis support and suicide prevention.",
    available: "24/7 Available",
  },
  {
    id: "ec-3",
    name: "College Psychological Crisis Hotline",
    phone: "+91 (555) 0122",
    description: "Direct line to on-call campus clinical psychologist.",
    available: "8:00 AM – 10:00 PM IST",
  },
];

export interface SeedDataBundle {
  users: User[];
  slots: Slot[];
  bookings: Booking[];
  notifications: NotificationItem[];
  conversations: Conversation[];
  messages: MessageItem[];
  session_records: SessionRecordItem[];
  documents: DocumentItem[];
  resources: Resource[];
  roster: RosterEntry[];
  audit: AuditEvent[];
}

export const PERMANENT_ADMIN_ID = "admin";
export const PERMANENT_ADMIN_PASSWORD = "admin@1234";

export async function buildSeedData(): Promise<SeedDataBundle> {
  const now = new Date().toISOString();
  const salt = generateSalt();
  const passwordHash = await hashPassword(PERMANENT_ADMIN_PASSWORD, salt);

  const users: User[] = [
    {
      id: "admin-1",
      role: "admin",
      name: "Administrator",
      email: PERMANENT_ADMIN_ID,
      department: "Campus Health Administration",
      passwordHash,
      salt,
      mustChangePassword: false,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    users,
    slots: [],
    bookings: [],
    notifications: [],
    conversations: [],
    messages: [],
    session_records: [],
    documents: [],
    resources: [],
    roster: [],
    audit: [],
  };
}
