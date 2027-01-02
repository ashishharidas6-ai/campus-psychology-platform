import { defineHandler } from "nitro";
import { sql, ensureAdminSeeded } from "../../utils/db";

export default defineHandler(async () => {
  await ensureAdminSeeded();
  const rows = await sql`
    SELECT 'users' AS tbl, count(*)::int AS count FROM users
    UNION ALL SELECT 'slots', count(*)::int FROM slots
    UNION ALL SELECT 'bookings', count(*)::int FROM bookings
    UNION ALL SELECT 'conversations', count(*)::int FROM conversations
    UNION ALL SELECT 'messages', count(*)::int FROM messages
    UNION ALL SELECT 'notifications', count(*)::int FROM notifications
    UNION ALL SELECT 'roster', count(*)::int FROM roster
    UNION ALL SELECT 'session_records', count(*)::int FROM session_records
    UNION ALL SELECT 'documents', count(*)::int FROM documents
    UNION ALL SELECT 'resources', count(*)::int FROM resources
    UNION ALL SELECT 'audit', count(*)::int FROM audit
    ORDER BY tbl
  `;
  const counts: Record<string, number> = {};
  for (const r of rows) {
    counts[String(r.tbl)] = Number(r.count);
  }
  return { ok: true, counts, timestamp: new Date().toISOString() };
});
