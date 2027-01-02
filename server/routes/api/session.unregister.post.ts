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

  await sql`
    UPDATE user_sessions
    SET status = 'ended'
    WHERE id = ${`session-${tabId}`} AND user_id = ${userId}
  `;

  return { ok: true };
});
