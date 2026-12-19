import {
  bookings,
  slots,
  messages,
  resources,
  documents,
  users,
  onDutyRoster,
  type Booking,
  type Slot,
  type MessageItem,
  type Resource,
  type DocumentItem,
  type User,
} from "@/data/sampleData";

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getBookings(): Promise<Booking[]> {
  await delay();
  return [...bookings];
}

export async function requestBooking(data: {
  studentId: string;
  studentName: string;
  counselorId: string;
  counselorName: string;
  date: string;
  startTime: string;
  endTime: string;
  note?: string;
}): Promise<Booking> {
  await delay();
  const newBooking: Booking = {
    id: `b-${Date.now()}`,
    ...data,
    status: "requested",
  };
  bookings.push(newBooking);
  return newBooking;
}

export async function approveBooking(id: string): Promise<Booking> {
  await delay();
  const b = bookings.find((item) => item.id === id);
  if (b) {
    b.status = "approved";
  }
  return b as Booking;
}

export async function declineBooking(id: string): Promise<Booking> {
  await delay();
  const b = bookings.find((item) => item.id === id);
  if (b) {
    b.status = "declined";
  }
  return b as Booking;
}

export async function getSlots(): Promise<Slot[]> {
  await delay();
  return [...slots];
}

export async function getMessages(): Promise<MessageItem[]> {
  await delay();
  return [...messages];
}

export async function sendMessage(data: {
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
}): Promise<MessageItem> {
  await delay();
  const msg: MessageItem = {
    id: `m-${Date.now()}`,
    ...data,
    timestamp: new Date().toISOString().replace("T", " ").substring(0, 16),
    read: false,
  };
  messages.push(msg);
  return msg;
}

export async function getAllResources(): Promise<Resource[]> {
  await delay();
  return [...resources];
}

export async function toggleResourcePublish(id: string): Promise<Resource> {
  await delay();
  const res = resources.find((r) => r.id === id);
  if (res) {
    res.isPublished = !res.isPublished;
  }
  return res as Resource;
}

export async function getUsers(): Promise<User[]> {
  await delay();
  return [...users];
}

export async function inviteCounselor(name: string, email: string): Promise<User> {
  await delay();
  const newUser: User = {
    id: `user-${Date.now()}`,
    name,
    email,
    role: "counselor",
    department: "Clinical Counseling",
  };
  users.push(newUser);
  return newUser;
}

export async function getDocuments(): Promise<DocumentItem[]> {
  await delay();
  return [...documents];
}

export async function uploadDocument(file: File, studentId: string): Promise<DocumentItem> {
  await delay();
  const newDoc: DocumentItem = {
    id: `doc-${Date.now()}`,
    studentName: studentId === "user-1" ? "Arjun Mehta" : "Student",
    fileName: file.name,
    uploadedAt: new Date().toISOString().replace("T", " ").substring(0, 16),
    status: "pending",
    extractedFields: {
      diagnosis: "General Wellness / Consultation",
      recommendedRestDays: "2 Days",
      doctorName: "Dr. Medical Officer",
      issueDate: new Date().toISOString().split("T")[0],
    },
  };
  documents.push(newDoc);
  return newDoc;
}

export async function getOnDutyRoster() {
  await delay();
  return [...onDutyRoster];
}
