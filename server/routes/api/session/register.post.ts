import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";
import { sql } from "../../utils/db";

export default defineHandler(async (event) => {
  const body = await readBody<{
    userId?: string;
    tabId?: string;
    userAgent?: string;
  }>(event);

  const userId = (body?.userId ?? "").trim();
  const tabId = (body?.tabId ?? "").trim() || crypto.randomUUID();
  const userAgent = body?.userAgent ? String(body.userAgent) : null;

  if (!userId || !tabId) {
    throw createError({
      statusCode: 400,
      statusMessage: "userId and tabId are required",
    });
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString(); // 10 min TTL

  // Mark any existing sessions for this tab as ended
  await sql`
    UPDATE user_sessions
    SET status = 'ended'
    WHERE tab_id = ${tabId} AND user_id = ${userId}
  `;

  // Upsert this session
  await sql`
    INSERT INTO user_sessions (id, user_id, tab_id, user_agent, status, created_at, last_heartbeat, expires_at)
    VALUES (${`session-${tabId}`}, ${userId}, ${tabId}, ${userAgent}, 'active', ${now.toISOString()}, ${now.toISOString()}, ${expiresAt})
    ON CONFLICT (id) DO UPDATE SET
      status = 'active',
      user_agent = EXCLUDED.user_agent,
      last_heartbeat = EXCLUDED.last_heartbeat,
      expires_at = EXCLUDED.expires_at
  `;

  // Clean up expired sessions for this user
  await sql`
    UPDATE user_sessions
    SET status = 'expired'
    WHERE user_id = ${userId} AND status = 'active' AND expires_at < NOW()
  `;

  return {
    ok: true,
    sessionId: `session-${tabId}`,
    tabId,
    expiresAt,
  };
});
