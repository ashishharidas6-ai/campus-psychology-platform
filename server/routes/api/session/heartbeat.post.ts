import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";
import { sql } from "../../utils/db";

export default defineHandler(async (event) => {
  const body = await readBody<{
    userId?: string;
    tabId?: string;
  }>(event);

  const userId = (body?.userId ?? "").trim();
  const tabId = (body?.tabId ?? "").trim();

  if (!userId || !tabId) {
    throw createError({
      statusCode: 400,
      statusMessage: "userId and tabId are required",
    });
  }

  const sessionId = `session-${tabId}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

  const rows = await sql`
    SELECT id FROM user_sessions WHERE id = ${sessionId} AND user_id = ${userId} LIMIT 1
  `;

  if (rows.length === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: "Session not found",
    });
  }

  await sql`
    UPDATE user_sessions
    SET last_heartbeat = ${now.toISOString()}, expires_at = ${expiresAt}
    WHERE id = ${sessionId}
  `;

  return { ok: true, sessionId, expiresAt };
});
