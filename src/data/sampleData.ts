import { format, addDays, subDays, subHours, parseISO } from "date-fns";

// IST timezone offset: Asia/Kolkata is UTC+5:30
// We'll use date-fns with IST by adding 5h30m to UTC times
const IST_OFFSET_MINUTES = 5 * 60 + 30;

export function toIST(date: Date | string): Date {
  const d = typeof date === "string" ? parseISO(date) : new Date(date);
  // Convert to IST by adding offset
  return new Date(d.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
}

export function formatIST(date: Date | string, fmt: string): string {
  const d = toIST(date);
  return format(d, fmt);
}

// ============================================================
// Types
// ============================================================

export type UserRole = "student" | "counselor" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  college: string;
  studentId?: string;
  employeeId?: string;
  avatar?: string;
}

export interface Slot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  counselorId: string;
  counselorName: string;
  status: "available" | "requested" | "booked" | "unavailable";
  bookedBy?: string;
}

export interface Booking {
  id: string;
  studentId: string;
  studentName: string;
  counselorId: string;
  counselorName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: "requested" | "approved" | "declined" | "completed" | "cancelled";
  note?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  timestamp: string;
  read: boolean;
}

export interface Resource {
  id: string;
  title: string;
  description: string;
  category: string;
  fileType: "pdf" | "link" | "video";
  fileUrl?: string;
  lastReviewed: string;
  isPublished: boolean;
  downloads: number;
}

export interface Document {
  id: string;
  studentId: string;
  studentName: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedAt: string;
  status: "pending" | "reviewed" | "rejected";
  extractedFields?: Record<string, string>;
}

export interface OnDutyRoster {
  id: string;
  date: string;
  counselorId: string;
  counselorName: string;
  phone: string;
  email: string;
}

// ============================================================
// Sample Users
// ============================================================

export const currentUser: User = {
  id: "user-1",
  name: "Arjun Mehta",
  email: "arjun.mehta@college.edu",
  role: "student",
  college: "Springfield College",
  studentId: "SC2023001",
};

export const users: User[] = [
  {
    id: "user-1",
    name: "Arjun Mehta",
    email: "arjun.mehta@college.edu",
    role: "student",
    college: "Springfield College",
    studentId: "SC2023001",
  },
  {
    id: "user-2",
    name: "Dr. Sarah Johnson",
    email: "sarah.johnson@college.edu",
    role: "counselor",
    college: "Springfield College",
    employeeId: "EMP-001",
  },
  {
    id: "user-3",
    name: "Dr. Rajesh Patel",
    email: "rajesh.patel@college.edu",
    role: "counselor",
    college: "Springfield College",
    employeeId: "EMP-002",
  },
  {
    id: "user-4",
    name: "Admin User",
    email: "admin@college.edu",
    role: "admin",
    college: "Springfield College",
  },
];

// ============================================================
// Sample Slots (for booking)
// ============================================================

const today = new Date();
const tomorrow = addDays(today, 1);
const dayAfter = addDays(today, 2);

export const slots: Slot[] = [
  // Today - available
  {
    id: "slot-1",
    date: format(today, "yyyy-MM-dd"),
    startTime: "09:00",
    endTime: "09:30",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "available",
  },
  {
    id: "slot-2",
    date: format(today, "yyyy-MM-dd"),
    startTime: "09:30",
    endTime: "10:00",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "available",
  },
  {
    id: "slot-3",
    date: format(today, "yyyy-MM-dd"),
    startTime: "10:00",
    endTime: "10:30",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "requested",
    bookedBy: "user-1",
  },
  {
    id: "slot-4",
    date: format(today, "yyyy-MM-dd"),
    startTime: "10:30",
    endTime: "11:00",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "unavailable",
  },
  {
    id: "slot-5",
    date: format(today, "yyyy-MM-dd"),
    startTime: "11:00",
    endTime: "11:30",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "available",
  },
  {
    id: "slot-6",
    date: format(today, "yyyy-MM-dd"),
    startTime: "14:00",
    endTime: "14:30",
    counselorId: "user-3",
    counselorName: "Dr. Rajesh Patel",
    status: "available",
  },
  {
    id: "slot-7",
    date: format(today, "yyyy-MM-dd"),
    startTime: "14:30",
    endTime: "15:00",
    counselorId: "user-3",
    counselorName: "Dr. Rajesh Patel",
    status: "booked",
    bookedBy: "user-1",
  },
  // Tomorrow
  {
    id: "slot-8",
    date: format(tomorrow, "yyyy-MM-dd"),
    startTime: "09:00",
    endTime: "09:30",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "available",
  },
  {
    id: "slot-9",
    date: format(tomorrow, "yyyy-MM-dd"),
    startTime: "10:00",
    endTime: "10:30",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "available",
  },
  {
    id: "slot-10",
    date: format(tomorrow, "yyyy-MM-dd"),
    startTime: "11:00",
    endTime: "11:30",
    counselorId: "user-3",
    counselorName: "Dr. Rajesh Patel",
    status: "available",
  },
  // Day after
  {
    id: "slot-11",
    date: format(dayAfter, "yyyy-MM-dd"),
    startTime: "09:00",
    endTime: "09:30",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    status: "available",
  },
  {
    id: "slot-12",
    date: format(dayAfter, "yyyy-MM-dd"),
    startTime: "10:00",
    endTime: "10:30",
    counselorId: "user-3",
    counselorName: "Dr. Rajesh Patel",
    status: "available",
  },
];

// ============================================================
// Sample Bookings
// ============================================================

export const bookings: Booking[] = [
  {
    id: "booking-1",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    date: format(addDays(today, 3), "yyyy-MM-dd"),
    startTime: "10:00",
    endTime: "10:30",
    status: "approved",
    note: "Feeling anxious about upcoming exams",
    createdAt: format(subDays(today, 2), "yyyy-MM-dd HH:mm"),
  },
  {
    id: "booking-2",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    counselorId: "user-3",
    counselorName: "Dr. Rajesh Patel",
    date: format(addDays(today, 5), "yyyy-MM-dd"),
    startTime: "14:00",
    endTime: "14:30",
    status: "requested",
    createdAt: format(subDays(today, 1), "yyyy-MM-dd HH:mm"),
  },
  {
    id: "booking-3",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    date: format(subDays(today, 7), "yyyy-MM-dd"),
    startTime: "11:00",
    endTime: "11:30",
    status: "completed",
    note: "Discussed stress management techniques",
    createdAt: format(subDays(today, 10), "yyyy-MM-dd HH:mm"),
  },
];

// ============================================================
// Sample Messages
// ============================================================

export const messages: Message[] = [
  {
    id: "msg-1",
    conversationId: "conv-1",
    senderId: "user-2",
    senderName: "Dr. Sarah Johnson",
    senderRole: "counselor",
    text: "Hello Arjun, I received your booking request. Let's schedule a time that works for you.",
    timestamp: format(subHours(subDays(today, 1), 2), "yyyy-MM-dd'T'HH:mm:ss"),
    read: true,
  },
  {
    id: "msg-2",
    conversationId: "conv-1",
    senderId: "user-1",
    senderName: "Arjun Mehta",
    senderRole: "student",
    text: "Thank you Dr. Johnson. I'm available tomorrow afternoon or Friday morning.",
    timestamp: format(subHours(subDays(today, 1), 1), "yyyy-MM-dd'T'HH:mm:ss"),
    read: true,
  },
  {
    id: "msg-3",
    conversationId: "conv-1",
    senderId: "user-2",
    senderName: "Dr. Sarah Johnson",
    senderRole: "counselor",
    text: "Great, I have a slot tomorrow at 2:00 PM. Shall I book it for you?",
    timestamp: format(subHours(subDays(today, 1), 0), "yyyy-MM-dd'T'HH:mm:ss"),
    read: false,
  },
];

// ============================================================
// Sample Resources
// ============================================================

export const resources: Resource[] = [
  {
    id: "res-1",
    title: "Managing Exam Anxiety",
    description: "Practical techniques to stay calm and focused during exam season.",
    category: "Wellness",
    fileType: "pdf",
    fileUrl: "/resources/exam-anxiety.pdf",
    lastReviewed: "2024-11-15",
    isPublished: true,
    downloads: 124,
  },
  {
    id: "res-2",
    title: "Sleep Hygiene for Students",
    description: "Tips for better sleep and rest to support mental health.",
    category: "Wellness",
    fileType: "pdf",
    fileUrl: "/resources/sleep-hygiene.pdf",
    lastReviewed: "2024-10-20",
    isPublished: true,
    downloads: 89,
  },
  {
    id: "res-3",
    title: "Crisis Support Guide",
    description: "What to do in a mental health emergency and who to contact.",
    category: "Emergency",
    fileType: "pdf",
    fileUrl: "/resources/crisis-guide.pdf",
    lastReviewed: "2024-11-01",
    isPublished: true,
    downloads: 203,
  },
  {
    id: "res-4",
    title: "Building Resilience",
    description: "Strategies for bouncing back from setbacks and challenges.",
    category: "Self-Help",
    fileType: "link",
    fileUrl: "https://college.edu/resources/resilience",
    lastReviewed: "2024-09-10",
    isPublished: true,
    downloads: 67,
  },
  {
    id: "res-5",
    title: "Mindfulness Meditation",
    description: "Guided audio sessions for daily mindfulness practice.",
    category: "Wellness",
    fileType: "video",
    fileUrl: "/resources/mindfulness.mp4",
    lastReviewed: "2024-11-10",
    isPublished: false,
    downloads: 45,
  },
];

// ============================================================
// Sample Documents
// ============================================================

export const documents: Document[] = [
  {
    id: "doc-1",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    fileName: "medical-certificate.pdf",
    fileSize: 245760,
    fileType: "application/pdf",
    uploadedAt: format(subDays(today, 1), "yyyy-MM-dd HH:mm"),
    status: "pending",
    extractedFields: {
      "Student Name": "Arjun Mehta",
      "Student ID": "SC2023001",
      "Date of Issue": "2024-11-10",
      "Diagnosis": "Adjustment disorder with anxiety",
      "Recommended Accommodations": "Extended exam time, reduced course load",
      "Valid Until": "2024-12-10",
    },
  },
  {
    id: "doc-2",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    fileName: "counselor-referral.pdf",
    fileSize: 189440,
    fileType: "application/pdf",
    uploadedAt: format(subDays(today, 3), "yyyy-MM-dd HH:mm"),
    status: "reviewed",
  },
];

// ============================================================
// Sample On-Duty Roster
// ============================================================

export const onDutyRoster: OnDutyRoster[] = [
  {
    id: "roster-1",
    date: format(today, "yyyy-MM-dd"),
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    phone: "+91-98765-43210",
    email: "sarah.johnson@college.edu",
  },
  {
    id: "roster-2",
    date: format(addDays(today, 1), "yyyy-MM-dd"),
    counselorId: "user-3",
    counselorName: "Dr. Rajesh Patel",
    phone: "+91-98765-43211",
    email: "rajesh.patel@college.edu",
  },
];

// ============================================================
// Emergency Contacts
// ============================================================

export const emergencyContacts = {
  campusEmergency: "+91-98765-43200",
  campusEmergencyLabel: "Campus Security (24/7)",
  onDutyCounselor: {
    name: "Dr. Sarah Johnson",
    phone: "+91-98765-43210",
    email: "sarah.johnson@college.edu",
    available: true,
  },
  nationalHelplines: [
    {
      name: "iCall Psychological Counselling",
      number: "+91-22-2556-3291",
      verified: true,
      note: "VERIFIED - Mon-Sat 10am-8pm",
    },
    {
      name: "Vandrevala Foundation",
      number: "+91-99996-66555",
      verified: true,
      note: "VERIFIED - 24/7",
    },
    {
      name: "National Suicide Prevention Helpline",
      number: "1800-599-0019",
      verified: false,
      note: "VERIFY - Government helpline",
    },
    {
      name: "Snehi India",
      number: "+91-11-6597-8181",
      verified: false,
      note: "VERIFY - Mon-Sat 10am-6pm",
    },
  ],
};