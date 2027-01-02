// Neon Database Client & shared server helpers (server-side only).
// Always import sql explicitly in handlers: `import { sql } from '../../utils/db';`
import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL!);

export const PERMANENT_ADMIN_ID = "admin";
export const PERMANENT_ADMIN_PASSWORD = "admin@1234";

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const matches = hex.match(/.{1,2}/g) || [];
  return new Uint8Array(matches.map((byte) => parseInt(byte, 16)));
}

export function generateSalt(length = 16): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const saltBytes = fromHex(salt);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 10000,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return toHex(derivedBits);
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const computed = await hashPassword(password, salt);
  if (computed.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function toIso(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export function mapPublicUser(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    role: String(row.role) as "student" | "counselor" | "admin",
    name: String(row.name),
    email: String(row.email),
    department: row.department ? String(row.department) : undefined,
    firstname: row.firstname ? String(row.firstname) : undefined,
    lastname: row.lastname ? String(row.lastname) : undefined,
    year: row.year !== null && row.year !== undefined ? Number(row.year) : undefined,
    semester: row.semester !== null && row.semester !== undefined ? Number(row.semester) : undefined,
    batch: row.batch ? String(row.batch) : undefined,
    registrationCompleted: Boolean(row.registration_completed),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    mustChangePassword: Boolean(row.must_change_password),
    failedAttempts: Number(row.failed_attempts ?? 0),
    lockedUntil: toIsoOrNull(row.locked_until),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

let adminSeedPromise: Promise<void> | null = null;

export async function ensureAdminSeeded(): Promise<void> {
  if (adminSeedPromise) return adminSeedPromise;
  adminSeedPromise = (async () => {
    const existing = await sql`
      SELECT id FROM users WHERE id = 'admin-1' OR lower(email) = ${PERMANENT_ADMIN_ID} LIMIT 1
    `;
    if (existing.length > 0) return;

    const now = new Date().toISOString();
    const salt = generateSalt();
    const passwordHash = await hashPassword(PERMANENT_ADMIN_PASSWORD, salt);

    await sql`
      INSERT INTO users (
        id, role, name, email, department, password_hash, salt,
        must_change_password, failed_attempts, locked_until, created_at, updated_at
      )
      VALUES (
        'admin-1', 'admin', 'Administrator', ${PERMANENT_ADMIN_ID},
        'Campus Health Administration', ${passwordHash}, ${salt},
        false, 0, NULL, ${now}, ${now}
      )
      ON CONFLICT (id) DO NOTHING
    `;
  })().catch((err) => {
    adminSeedPromise = null;
    throw err;
  });
  return adminSeedPromise;
}
