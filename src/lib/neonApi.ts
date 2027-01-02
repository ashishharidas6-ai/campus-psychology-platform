import type {
  Booking,
  NotificationItem,
  Resource,
  SessionRecordItem,
  Slot,
} from "@/data/sampleData";
import { neonQuery, neonQueryOne } from "@/integrations/neon/client";

// Dual-database architecture: read-only analytics query layer.
//
// All functions query Neon (the read-only mirror) and degrade gracefully to an
// empty/default result when the Neon client is not configured
// (VITE_NEON_DATABASE_URL unset) or a query fails. Supabase remains the
// authoritative source for all reads that power the UI; these functions are
// used only for analytics dashboards and read-heavy reporting.

type BookingStat = { status: string; count: number };
type CounselorLoad = { counselorId: string; counselorName: string; sessions: number };
type BookingTrend = { day: string; bookings: number };
type ResourcePopularity = { category: string; downloads: number; resources: number };
type PlatformOverview = {
  totalUsers: number;
  totalBookings: number;
  totalCounselors: number;
  totalStudents: number;
  pendingBookings: number;
  completedSessions: number;
};

/**
 * Booking counts grouped by status.
 */
export async function getBookingStats(): Promise<BookingStat[]> {
  try {
    const rows = await neonQuery<BookingStat & { count: string }>`
      SELECT status, count(*)::text AS count
      FROM bookings
      GROUP BY status
      ORDER BY status
    `;
    return rows.map((r) => ({ status: r.status, count: Number(r.count) }));
  } catch {
    return [];
  }
}

/**
 * Completed session count per counselor (workload).
 */
export async function getCounselorWorkload(): Promise<CounselorLoad[]> {
  try {
    const rows = await neonQuery<CounselorLoad & { sessions: string }>`
      SELECT
        counselor_id AS counselorId,
        counselor_name AS counselorName,
        count(*)::text AS sessions
      FROM bookings
      WHERE status IN ('approved', 'completed')
      GROUP BY counselor_id, counselor_name
      ORDER BY sessions DESC
    `;
    return rows.map((r) => ({
      counselorId: r.counselorId,
      counselorName: r.counselorName,
      sessions: Number(r.sessions),
    }));
  } catch {
    return [];
  }
}

/**
 * Booking request volume per day (last 14 days), for demand trends.
 */
export async function getBookingTrends(): Promise<BookingTrend[]> {
  try {
    const rows = await neonQuery<BookingTrend & { bookings: string }>`
      SELECT
        starts_at::date AS day,
        count(*)::text AS bookings
      FROM bookings
      WHERE starts_at >= NOW() - INTERVAL '14 days'
      GROUP BY starts_at::date
      ORDER BY day ASC
    `;
    return rows.map((r) => ({ day: String(r.day), bookings: Number(r.bookings) }));
  } catch {
    return [];
  }
}

/**
 * Resource download totals grouped by category.
 */
export async function getResourcePopularity(): Promise<ResourcePopularity[]> {
  try {
    const rows = await neonQuery<ResourcePopularity & { downloads: string }>`
      SELECT
        category,
        sum(downloads)::text AS downloads,
        count(*)::text AS resources
      FROM resources
      WHERE published = true
      GROUP BY category
      ORDER BY downloads DESC
    `;
    return rows.map((r) => ({
      category: r.category,
      downloads: Number(r.downloads),
      resources: Number(r.resources),
    }));
  } catch {
    return [];
  }
}

/**
 * High-level platform overview for admin dashboards.
 */
export async function getPlatformOverview(): Promise<PlatformOverview> {
  const defaults: PlatformOverview = {
    totalUsers: 0,
    totalBookings: 0,
    totalCounselors: 0,
    totalStudents: 0,
    pendingBookings: 0,
    completedSessions: 0,
  };
  try {
    const [users, bookings, pending, completed, roles] = await Promise.all([
      neonQueryOne<{ total: string }>`SELECT count(*)::text AS total FROM users`,
      neonQueryOne<{ total: string }>`SELECT count(*)::text AS total FROM bookings`,
      neonQueryOne<{ total: string }>`SELECT count(*)::text AS total FROM bookings WHERE status = 'requested'`,
      neonQueryOne<{ total: string }>`SELECT count(*)::text AS total FROM bookings WHERE status = 'completed'`,
      neonQuery<{ role: string; total: string }>`SELECT role, count(*)::text AS total FROM users GROUP BY role`,
    ]);
    const countRole = (role: string) =>
      Number(roles.find((r) => r.role === role)?.total ?? 0);
    return {
      totalUsers: Number(users?.total ?? 0),
      totalBookings: Number(bookings?.total ?? 0),
      totalCounselors: countRole("counselor"),
      totalStudents: countRole("student"),
      pendingBookings: Number(pending?.total ?? 0),
      completedSessions: Number(completed?.total ?? 0),
    };
  } catch {
    return defaults;
  }
}

/**
 * Recent audit events for activity feeds.
 */
export async function getRecentAuditEvents(limit = 50): Promise<Array<{
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  at: string;
}>> {
  try {
    const rows = await neonQuery<{
      id: string;
      actor_id: string | null;
      action: string;
      entity_type: string;
      entity_id: string;
      at: string;
    }>`
      SELECT id, actor_id, action, entity_type, entity_id, at
      FROM audit
      ORDER BY at DESC
      LIMIT ${limit}
    `;
    return rows.map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      at: r.at,
    }));
  } catch {
    return [];
  }
}

/**
 * Booking history mapped to the app Booking type (read-only mirror).
 */
export async function getMirroredBookings(): Promise<Booking[]> {
  try {
    const rows = await neonQuery<{
      id: string;
      slot_id: string;
      student_id: string;
      student_name: string;
      counselor_id: string;
      counselor_name: string;
      starts_at: string;
      ends_at: string;
      status: Booking["status"];
      request_note: string | null;
      decline_reason: string | null;
      created_at: string;
      updated_at: string;
      decided_at: string | null;
    }>`
      SELECT id, slot_id, student_id, student_name, counselor_id, counselor_name,
             starts_at, ends_at, status, request_note, decline_reason,
             created_at, updated_at, decided_at
      FROM bookings
      ORDER BY created_at DESC
    `;
    return rows.map((r) => ({
      id: r.id,
      slotId: r.slot_id,
      studentId: r.student_id,
      studentName: r.student_name,
      counselorId: r.counselor_id,
      counselorName: r.counselor_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      status: r.status,
      requestNote: r.request_note ?? undefined,
      declineReason: r.decline_reason ?? undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      decidedAt: r.decided_at ?? undefined,
    }));
  } catch {
    return [];
  }
}

/**
 * Session records mapped to the app type (read-only mirror).
 */
export async function getMirroredSessionRecords(): Promise<SessionRecordItem[]> {
  try {
    const rows = await neonQuery<{
      id: string;
      booking_id: string;
      counselor_id: string;
      student_id: string;
      student_ref: string;
      notes: string;
      action_plan: string;
      follow_up_date: string | null;
      created_at: string;
      updated_at: string;
      deleted_at: string | null;
    }>`
      SELECT id, booking_id, counselor_id, student_id, student_ref, notes,
             action_plan, follow_up_date, created_at, updated_at, deleted_at
      FROM session_records
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
    `;
    return rows.map((r) => ({
      id: r.id,
      bookingId: r.booking_id,
      counselorId: r.counselor_id,
      studentId: r.student_id,
      studentRef: r.student_ref,
      notes: r.notes,
      actionPlan: r.action_plan,
      followUpDate: r.follow_up_date ?? undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      deletedAt: r.deleted_at,
    }));
  } catch {
    return [];
  }
}

/**
 * Notifications mapped to the app type (read-only mirror).
 */
export async function getMirroredNotifications(userId?: string): Promise<NotificationItem[]> {
  try {
    const rows = userId
      ? await neonQuery<{
          id: string;
          user_id: string;
          type: NotificationItem["type"];
          message: string;
          booking_id: string | null;
          read_at: string | null;
          created_at: string;
        }>`
          SELECT id, user_id, type, message, booking_id, read_at, created_at
          FROM notifications
          WHERE user_id = ${userId}
          ORDER BY created_at DESC
        `
      : await neonQuery<{
          id: string;
          user_id: string;
          type: NotificationItem["type"];
          message: string;
          booking_id: string | null;
          read_at: string | null;
          created_at: string;
        }>`
          SELECT id, user_id, type, message, booking_id, read_at, created_at
          FROM notifications
          ORDER BY created_at DESC
        `;
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      type: r.type,
      message: r.message,
      bookingId: r.booking_id ?? undefined,
      readAt: r.read_at,
      createdAt: r.created_at,
    }));
  } catch {
    return [];
  }
}

/**
 * Slots mapped to the app Slot type (read-only mirror).
 */
export async function getMirroredSlots(): Promise<Slot[]> {
  try {
    const rows = await neonQuery<{
      id: string;
      counselor_id: string;
      counselor_name: string;
      starts_at: string;
      ends_at: string;
      status: Slot["status"];
      created_at: string;
      updated_at: string;
    }>`
      SELECT id, counselor_id, counselor_name, starts_at, ends_at, status,
             created_at, updated_at
      FROM slots
      ORDER BY starts_at ASC
    `;
    return rows.map((r) => ({
      id: r.id,
      counselorId: r.counselor_id,
      counselorName: r.counselor_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      status: r.status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  } catch {
    return [];
  }
}

/**
 * Published resources mapped to the app Resource type (read-only mirror).
 */
export async function getMirroredResources(): Promise<Resource[]> {
  try {
    const rows = await neonQuery<{
      id: string;
      title: string;
      category: Resource["category"];
      summary: string;
      body: string;
      last_reviewed_at: string;
      published: boolean;
      downloads: number;
      file_url: string | null;
      created_at: string;
      updated_at: string;
    }>`
      SELECT id, title, category, summary, body, last_reviewed_at, published,
             downloads, file_url, created_at, updated_at
      FROM resources
      WHERE published = true
      ORDER BY downloads DESC
    `;
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      summary: r.summary,
      body: r.body,
      lastReviewedAt: r.last_reviewed_at,
      published: r.published,
      downloads: r.downloads,
      fileUrl: r.file_url ?? undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  } catch {
    return [];
  }
}
