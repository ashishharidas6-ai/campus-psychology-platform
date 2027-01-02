import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";
import {
  sql,
  ensureAdminSeeded,
  verifyPassword,
  mapPublicUser,
  makeId,
} from "../../../utils/db";

const LOCKOUT_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export default defineHandler(async (event) => {
  await ensureAdminSeeded();

  const body = await readBody<{ loginId?: string; password?: string }>(event);
  const normalizedLoginId = (body?.loginId ?? "").trim();
  const password = body?.password ?? "";

  if (!normalizedLoginId || !password) {
    throw createError({ statusCode: 400, statusMessage: "ID or password is incorrect" });
  }

  const normalizedEmail = normalizedLoginId.toLowerCase();
  const rows = await sql`
    SELECT * FROM users
    WHERE lower(email) = ${normalizedEmail} OR id = ${normalizedLoginId}
    LIMIT 1
  `;

  if (rows.length === 0) {
    throw createError({ statusCode: 401, statusMessage: "ID or password is incorrect" });
  }

  const target = rows[0] as Record<string, unknown>;
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  if (target.locked_until) {
    const lockEnd = new Date(String(target.locked_until)).getTime();
    if (lockEnd > now) {
      const remainingSec = Math.ceil((lockEnd - now) / 1000);
      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      throw createError({
        statusCode: 423,
        statusMessage: `Account is temporarily locked. Try again in ${mins}m ${secs}s.`,
      });
    }
  }

  if (!String(target.password_hash ?? "")) {
    throw createError({
      statusCode: 401,
      statusMessage:
        String(target.role ?? "student") === "student"
          ? "This student account uses Google sign-in (@tkmce.ac.in). Use 'Continue with Google' to sign in."
          : "No password is set for this account. Ask the admin to reset it.",
    });
  }

  const valid = await verifyPassword(
    password,
    String(target.salt ?? ""),
    String(target.password_hash ?? "")
  );

  const userId = String(target.id);

  if (!valid) {
    const nextAttempts = Number(target.failed_attempts ?? 0) + 1;
    const lockedUntil = nextAttempts >= MAX_ATTEMPTS
      ? new Date(now + LOCKOUT_MS).toISOString()
      : null;

    await sql`
      UPDATE users
      SET failed_attempts = ${nextAttempts}, locked_until = ${lockedUntil}, updated_at = ${nowIso}
      WHERE id = ${userId}
    `;
    await sql`
      INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
      VALUES (${makeId("audit")}, ${userId}, 'sign_in_failed', 'user', ${userId}, ${nowIso})
    `;

    if (lockedUntil) {
      throw createError({
        statusCode: 423,
        statusMessage: "Too many failed attempts. Account locked for 5 minutes.",
      });
    }
    throw createError({ statusCode: 401, statusMessage: "ID or password is incorrect" });
  }

  const updated = await sql`
    UPDATE users
    SET failed_attempts = 0, locked_until = NULL, updated_at = ${nowIso}
    WHERE id = ${userId}
    RETURNING *
  `;
  await sql`
    INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
    VALUES (${makeId("audit")}, ${userId}, 'sign_in_success', 'user', ${userId}, ${nowIso})
  `;

  return mapPublicUser(updated[0] as Record<string, unknown>);
});
