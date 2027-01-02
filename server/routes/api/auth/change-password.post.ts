import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";
import {
  sql,
  ensureAdminSeeded,
  generateSalt,
  hashPassword,
  mapPublicUser,
  makeId,
} from "../../../utils/db";

export default defineHandler(async (event) => {
  await ensureAdminSeeded();

  const body = await readBody<{ userId?: string; newPassword?: string }>(event);
  const userId = (body?.userId ?? "").trim();
  const newPassword = body?.newPassword ?? "";

  if (!userId || newPassword.length < 8) {
    throw createError({
      statusCode: 400,
      statusMessage: "Password must be at least 8 characters long.",
    });
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  const nowIso = new Date().toISOString();

  const rows = await sql`
    UPDATE users
    SET salt = ${salt}, password_hash = ${passwordHash}, must_change_password = false, updated_at = ${nowIso}
    WHERE id = ${userId}
    RETURNING *
  `;

  if (rows.length === 0) {
    throw createError({ statusCode: 404, statusMessage: "User not found." });
  }

  await sql`
    INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
    VALUES (${makeId("audit")}, ${userId}, 'password_changed', 'user', ${userId}, ${nowIso})
  `;

  return mapPublicUser(rows[0] as Record<string, unknown>);
});
