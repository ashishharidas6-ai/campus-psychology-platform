import {
  slots,
  bookings,
  messages,
  resources,
  documents,
  onDutyRoster,
  users,
  emergencyContacts,
  type Slot,
  type Booking,
  type Message,
  type Resource,
  type Document,
  type OnDutyRoster,
  type User,
} from "@/data/sampleData";
import { format, addDays } from "date-fns";

// Simulated network delay
const DELAY = 600;

function delay(ms: number = DELAY): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================
// Slots
// ============================================================

export async function getSlots(date?: string): Promise<Slot[]> {
  await delay();
  if (date) {
    return slots.filter((s) => s.date === date);
  }
  return [...slots];
}

export async function requestBooking(
  slotId: string,
  note?: string
): Promise<Booking> {
  await delay();
  const slot = slots.find((s) => s.id === slotId);
  if (!slot || slot.status !== "available") {
    throw new Error("Slot not available");
  }

  // Update slot status
  slot.status = "requested";

  const booking: Booking = {
    id: `booking-${Date.now()}`,
    studentId: "user-1",
    studentName: "Arjun Mehta",
    counselorId: slot.counselorId,
    counselorName: slot.counselorName,
    date: slot.date,
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: "requested",
    note,
    createdAt: format(new Date(), "yyyy-MM-dd HH:mm"),
  };

  // In a real app, this would be persisted
  return booking;
}

export async function approveBooking(bookingId: string): Promise<Booking> {
  await delay();
  const booking = bookings.find((b) => b.id === bookingId);
  if (!booking) throw new Error("Booking not found");
  booking.status = "approved";
  return { ...booking };
}

export async function declineBooking(
  bookingId: string,
  reason?: string
): Promise<Booking> {
  await delay();
  const booking = bookings.find((b) => b.id === bookingId);
  if (!booking) throw new Error("Booking not found");
  booking.status = "declined";
  return { ...booking };
}

export async function cancelBooking(bookingId: string): Promise<Booking> {
  await delay();
  const booking = bookings.find((b) => b.id === bookingId);
  if (!booking) throw new Error("Booking not found");
  booking.status = "cancelled";
  return { ...booking };
}

// ============================================================
// Messages
// ============================================================

export async function getMessages(
  conversationId: string
): Promise<Message[]> {
  await delay();
  return messages.filter((m) => m.conversationId === conversationId);
}

export async function sendMessage(
  conversationId: string,
  text: string,
  senderId: string,
  senderName: string,
  senderRole: "student" | "counselor" | "admin"
): Promise<Message> {
  await delay();
  const message: Message = {
    id: `msg-${Date.now()}`,
    conversationId,
    senderId,
    senderName,
    senderRole,
    text,
    timestamp: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
    read: false,
  };
  return message;
}

export async function markAsRead(messageId: string): Promise<void> {
  await delay();
  // Stub
}

// ============================================================
// Resources
// ============================================================

export async function getResources(): Promise<Resource[]> {
  await delay();
  return resources.filter((r) => r.isPublished);
}

export async function getAllResources(): Promise<Resource[]> {
  await delay();
  return [...resources];
}

export async function toggleResourcePublish(
  id: string
): Promise<Resource> {
  await delay();
  const resource = resources.find((r) => r.id === id);
  if (!resource) throw new Error("Resource not found");
  resource.isPublished = !resource.isPublished;
  return { ...resource };
}

// ============================================================
// Documents
// ============================================================

export async function uploadDocument(
  file: File,
  studentId: string
): Promise<Document> {
  await delay(1000); // Simulate upload time
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("File size exceeds 10 MB limit");
  }
  if (file.type !== "application/pdf") {
    throw new Error("Only PDF files are allowed");
  }

  const document: Document = {
    id: `doc-${Date.now()}`,
    studentId,
    studentName: "Arjun Mehta",
    fileName: file.name,
    fileSize: file.size,
    fileType: file.type,
    uploadedAt: format(new Date(), "yyyy-MM-dd HH:mm"),
    status: "pending",
  };
  return document;
}

export async function getDocuments(): Promise<Document[]> {
  await delay();
  return [...documents];
}

// ============================================================
// Users & Admin
// ============================================================

export async function getUsers(): Promise<User[]> {
  await delay();
  return [...users];
}

export async function getOnDutyRoster(): Promise<OnDutyRoster[]> {
  await delay();
  return [...onDutyRoster];
}

export async function updateOnDutyRoster(
  roster: OnDutyRoster[]
): Promise<OnDutyRoster[]> {
  await delay();
  return [...roster];
}

export async function inviteCounselor(
  name: string,
  email: string
): Promise<User> {
  await delay();
  const counselor: User = {
    id: `user-${Date.now()}`,
    name,
    email,
    role: "counselor",
    college: "Springfield College",
    employeeId: `EMP-${Date.now()}`,
  };
  return counselor;
}

// ============================================================
// Emergency
// ============================================================

export async function getEmergencyContacts() {
  await delay();
  return emergencyContacts;
}