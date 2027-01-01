import { generateSalt, hashPassword } from "@/lib/crypto";
import { getISTDayKeyByOffset, istDateTimeToUTC } from "@/lib/time";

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

export async function buildSeedData(): Promise<SeedDataBundle> {
  const now = new Date().toISOString();
  const demoPassword = "password123";

  const seedUserDefs: Array<{
    id: string;
    role: UserRole;
    name: string;
    email: string;
    department: string;
  }> = [
    {
      id: "user-1",
      role: "student",
      name: "Student Sample A",
      email: "student@springfield.edu",
      department: "Computer Science",
    },
    {
      id: "user-5",
      role: "student",
      name: "Student Sample B",
      email: "student2@springfield.edu",
      department: "Mechanical Engineering",
    },
    {
      id: "user-2",
      role: "counselor",
      name: "Dr. Sarah Johnson",
      email: "sarah.johnson@springfield.edu",
      department: "Lead Clinical Psychologist",
    },
    {
      id: "user-3",
      role: "counselor",
      name: "Dr. Michael Chen",
      email: "michael.chen@springfield.edu",
      department: "Senior Counselor",
    },
    {
      id: "user-4",
      role: "admin",
      name: "Admin Office",
      email: "admin@springfield.edu",
      department: "Campus Health Administration",
    },
  ];

  const users: User[] = await Promise.all(
    seedUserDefs.map(async (u) => {
      const salt = generateSalt();
      const passwordHash = await hashPassword(demoPassword, salt);
      return {
        ...u,
        passwordHash,
        salt,
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: now,
        updatedAt: now,
      };
    })
  );

  const todayKey = getISTDayKeyByOffset(0);
  const tomorrowKey = getISTDayKeyByOffset(1);
  const dayAfterKey = getISTDayKeyByOffset(2);

  const slots: Slot[] = [
    {
      id: "slot-1",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: istDateTimeToUTC(tomorrowKey, "10:00"),
      endsAt: istDateTimeToUTC(tomorrowKey, "10:45"),
      status: "open",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "slot-2",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: istDateTimeToUTC(tomorrowKey, "11:00"),
      endsAt: istDateTimeToUTC(tomorrowKey, "11:45"),
      status: "booked",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "slot-3",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: istDateTimeToUTC(tomorrowKey, "14:00"),
      endsAt: istDateTimeToUTC(tomorrowKey, "14:45"),
      status: "open",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "slot-4",
      counselorId: "user-3",
      counselorName: "Dr. Michael Chen",
      startsAt: istDateTimeToUTC(tomorrowKey, "15:00"),
      endsAt: istDateTimeToUTC(tomorrowKey, "15:45"),
      status: "open",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "slot-5",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: istDateTimeToUTC(dayAfterKey, "10:00"),
      endsAt: istDateTimeToUTC(dayAfterKey, "10:45"),
      status: "open",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "slot-6",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: istDateTimeToUTC(todayKey, "16:30"),
      endsAt: istDateTimeToUTC(todayKey, "17:15"),
      status: "open",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const bookings: Booking[] = [
    {
      id: "booking-1",
      slotId: "slot-2",
      studentId: "user-1",
      studentName: "Student Sample A",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: slots[1].startsAt,
      endsAt: slots[1].endsAt,
      status: "approved",
      requestNote: "Sample note: Initial consultation regarding exam stress.",
      createdAt: now,
      updatedAt: now,
      decidedAt: now,
    },
    {
      id: "booking-2",
      slotId: "slot-3",
      studentId: "user-5",
      studentName: "Student Sample B",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      startsAt: slots[2].startsAt,
      endsAt: slots[2].endsAt,
      status: "requested",
      requestNote: "Sample note: Requesting time management guidance.",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const conversations: Conversation[] = [
    {
      id: "conv-1",
      studentId: "user-1",
      studentName: "Student Sample A",
      counselorId: "user-2",
      counselorName: "Dr. Sarah Johnson",
      participants: [
        { userId: "user-1", lastReadAt: now },
        { userId: "user-2", lastReadAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const messages: MessageItem[] = [
    {
      id: "msg-1",
      conversationId: "conv-1",
      senderId: "user-2",
      senderName: "Dr. Sarah Johnson",
      body: "Sample message: Your appointment for tomorrow at 11:00 IST is confirmed.",
      sentAt: now,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "notif-1",
      userId: "user-1",
      type: "booking_approved",
      message: "Your consultation with Dr. Sarah Johnson is approved.",
      bookingId: "booking-1",
      readAt: null,
      createdAt: now,
    },
  ];

  const session_records: SessionRecordItem[] = [];

  const documents: DocumentItem[] = [
    {
      id: "doc-1",
      uploadedById: "user-2",
      studentRef: "SAMPLE-STU-001",
      docType: "Medical Certificate",
      fileName: "Sample_Medical_Certificate.pdf",
      extracted: {
        studentName: "Student Sample A",
        studentId: "SAMPLE-STU-001",
        docType: "Medical Certificate",
        issueDate: "2026-02-09",
        notes: "Sample extraction. Check every field.",
      },
      status: "uploaded",
      fileRefId: "missing-sample-file",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const resources: Resource[] = [
    {
      id: "res-1",
      title: "Managing Exam Anxiety & Panic",
      category: "Anxiety & Stress",
      summary: "Practical grounding techniques and breathing exercises for high-pressure academic assessments.",
      body: "Exam anxiety is common among college students. When experiencing acute anxiety, use the 5-4-3-2-1 grounding method: identify 5 things you can see, 4 things you can touch, 3 things you can hear, 2 things you can smell, and 1 thing you can taste. Maintain steady diaphragmatic breathing with 4 seconds in, 4 seconds hold, and 4 seconds out.",
      published: true,
      lastReviewedAt: "2026-01-15",
      downloads: 342,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "res-2",
      title: "Sleep Hygiene for Better Academic Focus",
      category: "Sleep Hygiene",
      summary: "Evidence-based routines to improve REM sleep and cognitive performance during semesters.",
      body: "Quality sleep is vital for memory consolidation. Avoid blue-light emitting screens 60 minutes before bed, keep your bedroom temperature around 18-20°C, and maintain a consistent sleep-wake schedule even on weekends.",
      published: true,
      lastReviewedAt: "2026-01-20",
      downloads: 518,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "res-3",
      title: "Coping with Burnout & Academic Fatigue",
      category: "Academic Pressure",
      summary: "Recognize the early signs of burnout and implement structured self-care boundaries.",
      body: "Burnout manifests as emotional exhaustion, cynicism, and reduced academic efficacy. Take short 10-minute breaks every 50 minutes of studying using the Pomodoro technique. Set firm boundaries around academic work after 9 PM.",
      published: true,
      lastReviewedAt: "2026-02-01",
      downloads: 289,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const roster: RosterEntry[] = [
    {
      id: "roster-1",
      counselorId: "user-2",
      name: "Dr. Sarah Johnson",
      phone: "+91 (555) 0142",
      onDuty: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "roster-2",
      counselorId: "user-3",
      name: "Dr. Michael Chen",
      phone: "+91 (555) 0188",
      onDuty: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const audit: AuditEvent[] = [];

  return {
    users,
    slots,
    bookings,
    notifications,
    conversations,
    messages,
    session_records,
    documents,
    resources,
    roster,
    audit,
  };
}
