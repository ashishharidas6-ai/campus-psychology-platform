import { defineHandler } from "nitro";
import { getQuery, createError } from "nitro/h3";
import { sql } from "../../utils/db";

export default defineHandler(async (event) => {
  const query = getQuery(event);
  const userId = (query.userId ?? "").toString().trim();

  if (!userId) {
    throw createError({
      statusCode: 400,
      statusMessage: "userId is required",
    });
  }

  const now = new Date().toISOString();

  // Mark expired sessions
  await sql`
    UPDATE user_sessions
    SET status = 'expired'
    WHERE user_id = ${userId} AND status = 'active' AND expires_at < ${now}
  `;

  const rows = await sql`
    SELECT id, user_id, tab_id, user_agent, status, created_at, last_heartbeat, expires_at
    FROM user_sessions
    WHERE user_id = ${userId}
    ORDER BY last_heartbeat DESC
  `;

  const sessions = rows.map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    tabId: String(row.tab_id),
    userAgent: row.user_agent ? String(row.user_agent) : null,
    status: String(row.status),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    lastHeartbeat: row.last_heartbeat instanceof Date ? row.last_heartbeat.toISOString() : String(row.last_heartbeat),
    expiresAt: row.expires_at instanceof Date ? row.expires_at.toISOString() : String(row.expires_at),
  }));

  return { ok: true, sessions };
});
