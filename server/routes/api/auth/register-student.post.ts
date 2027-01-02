import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";
import { sql, ensureAdminSeeded, mapPublicUser, makeId } from "../../../utils/db";

export default defineHandler(async (event) => {
  await ensureAdminSeeded();

  const body = await readBody<{
    id?: string;
    email?: string;
    firstname?: string;
    lastname?: string;
    year?: number;
    semester?: number;
    batch?: string;
    avatarUrl?: string;
    action?: "student_registered" | "student_profile_updated";
  }>(event);

  const email = (body?.email ?? "").trim().toLowerCase();
  const firstname = (body?.firstname ?? "").trim();
  const lastname = (body?.lastname ?? "").trim();
  const batch = (body?.batch ?? "").trim();
  const year = Number(body?.year ?? 1);
  const semester = Number(body?.semester ?? 1);

  if (!email || !firstname || !lastname || !batch) {
    throw createError({ statusCode: 400, statusMessage: "Missing required student profile fields." });
  }

  const existing = await sql`
    SELECT * FROM users WHERE lower(email) = ${email} OR id = ${body?.id ?? ""} LIMIT 1
  `;

  const nowIso = new Date().toISOString();
  const fullName = `${firstname} ${lastname}`.trim();
  const department = `Batch ${batch} • Year ${year}`;
  const userId = existing.length > 0
    ? String(existing[0].id)
    : (body?.id?.trim() || makeId("student"));

  const rows = await sql`
    INSERT INTO users (
      id, role, name, email, department, firstname, lastname, year, semester, batch,
      registration_completed, avatar_url, password_hash, salt,
      must_change_password, failed_attempts, locked_until, created_at, updated_at
    )
    VALUES (
      ${userId}, 'student', ${fullName}, ${email}, ${department}, ${firstname}, ${lastname},
      ${year}, ${semester}, ${batch}, true, ${body?.avatarUrl ?? null}, '', '',
      false, 0, NULL, ${nowIso}, ${nowIso}
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      email = EXCLUDED.email,
      department = EXCLUDED.department,
      firstname = EXCLUDED.firstname,
      lastname = EXCLUDED.lastname,
      year = EXCLUDED.year,
      semester = EXCLUDED.semester,
      batch = EXCLUDED.batch,
      registration_completed = true,
      avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url),
      updated_at = EXCLUDED.updated_at
    RETURNING *
  `;

  const alreadyRegistered = existing.length > 0;
  const action = body?.action ?? "student_registered";
  // Log new registrations and profile updates only. Signing in again with
  // Google re-sends the profile, which must not flood the audit log.
  if (!alreadyRegistered || action !== "student_registered") {
    await sql`
      INSERT INTO audit (id, actor_id, action, entity_type, entity_id, at)
      VALUES (
        ${makeId("audit")},
        ${userId},
        ${action},
        'user',
        ${userId},
        ${nowIso}
      )
    `;
  }

  return mapPublicUser(rows[0] as Record<string, unknown>);
});
