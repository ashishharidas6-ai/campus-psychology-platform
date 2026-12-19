import { format, subDays } from "date-fns";

export type UserRole = "student" | "counselor" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  avatar?: string;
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
  status: "requested" | "approved" | "declined" | "completed";
  note?: string;
}

export interface Slot {
  id: string;
  counselorId: string;
  counselorName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: "available" | "unavailable" | "booked";
}

export interface MessageItem {
  id: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
  timestamp: string;
  read: boolean;
}

export interface Resource {
  id: string;
  title: string;
  category: "Anxiety & Stress" | "Sleep Hygiene" | "Academic Pressure" | "Mindfulness";
  summary: string;
  content: string;
  isPublished: boolean;
  lastReviewed: string;
  downloads: number;
  fileUrl?: string;
}

export interface DocumentItem {
  id: string;
  studentName: string;
  fileName: string;
  uploadedAt: string;
  status: "pending" | "reviewed" | "rejected";
  extractedFields?: {
    diagnosis?: string;
    recommendedRestDays?: string;
    doctorName?: string;
    issueDate?: string;
  };
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  description: string;
  available: string;
}

export const users: User[] = [
  {
    id: "user-1",
    name: "Arjun Mehta",
    email: "arjun.mehta@college.edu",
    role: "student",
    department: "Computer Science",
  },
  {
    id: "user-2",
    name: "Dr. Sarah Johnson",
    email: "sarah.johnson@college.edu",
    role: "counselor",
    department: "Lead Clinical Psychologist",
  },
  {
    id: "user-3",
    name: "Dr. Michael Chen",
    email: "michael.chen@college.edu",
    role: "counselor",
    department: "Senior Counselor",
  },
  {
    id: "user-4",
    name: "Admin Office",
    email: "admin.wellness@college.edu",
    role: "admin",
    department: "Campus Health Administration",
  },
];

export const currentUser: User = users[0];

const today = new Date();
const todayStr = format(today, "yyyy-MM-dd");
const tomorrowStr = format(subDays(today, -1), "yyyy-MM-dd");
const dayAfterStr = format(subDays(today, -2), "yyyy-MM-dd");

export const slots: Slot[] = [
  { id: "s-1", counselorId: "user-2", counselorName: "Dr. Sarah Johnson", date: todayStr, startTime: "10:00", endTime: "10:45", status: "available" },
  { id: "s-2", counselorId: "user-2", counselorName: "Dr. Sarah Johnson", date: todayStr, startTime: "11:00", endTime: "11:45", status: "booked" },
  { id: "s-3", counselorId: "user-2", counselorName: "Dr. Sarah Johnson", date: todayStr, startTime: "14:00", endTime: "14:45", status: "available" },
  { id: "s-4", counselorId: "user-2", counselorName: "Dr. Sarah Johnson", date: todayStr, startTime: "15:00", endTime: "15:45", status: "available" },

  { id: "s-5", counselorId: "user-3", counselorName: "Dr. Michael Chen", date: tomorrowStr, startTime: "09:30", endTime: "10:15", status: "available" },
  { id: "s-6", counselorId: "user-3", counselorName: "Dr. Michael Chen", date: tomorrowStr, startTime: "10:30", endTime: "11:15", status: "available" },
  { id: "s-7", counselorId: "user-3", counselorName: "Dr. Michael Chen", date: tomorrowStr, startTime: "14:00", endTime: "14:45", status: "booked" },

  { id: "s-8", counselorId: "user-2", counselorName: "Dr. Sarah Johnson", date: dayAfterStr, startTime: "10:00", endTime: "10:45", status: "available" },
  { id: "s-9", counselorId: "user-2", counselorName: "Dr. Sarah Johnson", date: dayAfterStr, startTime: "11:30", endTime: "12:15", status: "available" },
];

export const bookings: Booking[] = [
  {
    id: "b-1",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    counselorId: "user-2",
    counselorName: "Dr. Sarah Johnson",
    date: todayStr,
    startTime: "11:00",
    endTime: "11:45",
    status: "approved",
    note: "Initial consultation regarding exam stress.",
  },
  {
    id: "b-2",
    studentId: "user-1",
    studentName: "Arjun Mehta",
    counselorId: "user-3",
    counselorName: "Dr. Michael Chen",
    date: tomorrowStr,
    startTime: "14:00",
    endTime: "14:45",
    status: "requested",
    note: "Follow-up on sleep schedule.",
  },
];

export const messages: MessageItem[] = [
  {
    id: "m-1",
    senderId: "user-2",
    senderName: "Dr. Sarah Johnson",
    recipientId: "user-1",
    text: "Hello Arjun, I received your booking request. Let's schedule a time that works for you.",
    timestamp: format(subDays(today, 1), "yyyy-MM-dd HH:mm"),
    read: true,
  },
  {
    id: "m-2",
    senderId: "user-1",
    senderName: "Arjun Mehta",
    recipientId: "user-2",
    text: "Thank you Dr. Johnson. I'm available tomorrow afternoon or Friday morning.",
    timestamp: format(subDays(today, 1), "yyyy-MM-dd HH:mm"),
    read: true,
  },
  {
    id: "m-3",
    senderId: "user-2",
    senderName: "Dr. Sarah Johnson",
    recipientId: "user-1",
    text: "Great, I have a slot tomorrow at 2:00 PM. Shall I book it for you?",
    timestamp: format(subDays(today, 0), "yyyy-MM-dd HH:mm"),
    read: false,
  },
];

export const resources: Resource[] = [
  {
    id: "res-1",
    title: "Managing Exam Anxiety & Panic",
    category: "Anxiety & Stress",
    summary: "Practical grounding techniques and breathing exercises for high-pressure academic assessments.",
    content: "Exam anxiety is common among college students. When experiencing acute anxiety, use the 5-4-3-2-1 grounding method: identify 5 things you can see, 4 things you can touch, 3 things you can hear, 2 things you can smell, and 1 thing you can taste. Maintain steady diaphragmatic breathing with 4 seconds in, 4 seconds hold, and 4 seconds out.",
    isPublished: true,
    lastReviewed: "2026-01-15",
    downloads: 342,
    fileUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
  },
  {
    id: "res-2",
    title: "Sleep Hygiene for Better Academic Focus",
    category: "Sleep Hygiene",
    summary: "Evidence-based routines to improve REM sleep and cognitive performance during semesters.",
    content: "Quality sleep is vital for memory consolidation. Avoid blue-light emitting screens 60 minutes before bed, keep your bedroom temperature around 18-20°C, and maintain a consistent sleep-wake schedule even on weekends.",
    isPublished: true,
    lastReviewed: "2026-01-20",
    downloads: 518,
    fileUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
  },
  {
    id: "res-3",
    title: "Coping with Burnout & Academic Fatigue",
    category: "Academic Pressure",
    summary: "Recognize the early signs of burnout and implement structured self-care boundaries.",
    content: "Burnout manifests as emotional exhaustion, cynicism, and reduced academic efficacy. Take short 10-minute breaks every 50 minutes of studying using the Pomodoro technique. Set firm boundaries around academic work after 9 PM.",
    isPublished: true,
    lastReviewed: "2026-02-01",
    downloads: 289,
    fileUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
  },
];

export const documents: DocumentItem[] = [
  {
    id: "doc-1",
    studentName: "Arjun Mehta",
    fileName: "Medical_Certificate_Dr_Patel.pdf",
    uploadedAt: "2026-02-10 14:30",
    status: "pending",
    extractedFields: {
      diagnosis: "Acute Viral Fever / Exhaustion",
      recommendedRestDays: "3 Days",
      doctorName: "Dr. R. Patel, MBBS",
      issueDate: "2026-02-09",
    },
  },
  {
    id: "doc-2",
    studentName: "Priya Sharma",
    fileName: "Counseling_Referral_Form.pdf",
    uploadedAt: "2026-02-08 11:15",
    status: "reviewed",
    extractedFields: {
      diagnosis: "Situational Anxiety",
      recommendedRestDays: "N/A",
      doctorName: "Dr. A. Verma",
      issueDate: "2026-02-08",
    },
  },
];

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

export const onDutyRoster = [
  {
    id: "od-1",
    date: format(today, "d MMM yyyy"),
    counselorName: "Dr. Sarah Johnson",
    email: "sarah.johnson@college.edu",
    phone: "+91 (555) 0142",
  },
];
