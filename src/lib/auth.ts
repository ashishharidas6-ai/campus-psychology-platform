import type { PublicUser, User, UserRole } from "@/data/sampleData";
import { generateSalt, hashPassword, verifyPassword } from "@/lib/crypto";
import { readCollection, withTransaction } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { sendOtpEmail } from "@/lib/email";
import { findUserByIdOrEmail, upsertStudentProfile } from "@/lib/supabaseApi";
import { isServerSyncEnabled, pullFromServer } from "@/lib/dbSync";
import { registerSession, unregisterSession } from "@/lib/session";

export type { PublicUser, User, UserRole };

export const ALLOWED_CAMPUS_DOMAIN = "tkmce.ac.in";
const OTP_STORAGE_KEY = "campus_care_reg_otp";
const PENDING_GOOGLE_KEY = "campus_care_pending_google";
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes

const SESSION_KEY = "campus_care_v2_session";
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;

export class AuthError extends Error {
  code: "Locked" | "Validation" | "NotAuthorized";
  constructor(code: "Locked" | "Validation" | "NotAuthorized", message: string) {
    super(message);
    this.name = code;
    this.code = code;
  }
}

function toPublicUser(user: User): PublicUser {
  const { passwordHash: _ph, salt: _s, ...pub } = user;
  return pub;
}

const memorySession = { current: null as PublicUser | null };

function saveSession(user: PublicUser | null): void {
  memorySession.current = user;
  if (typeof window !== "undefined" && window.sessionStorage) {
    if (user) {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  }
}

export function getSession(): PublicUser | null {
  if (typeof window !== "undefined" && window.sessionStorage) {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PublicUser;
    } catch {
      return null;
    }
  }
  return memorySession.current;
}

export function getCurrentUser(): PublicUser {
  const session = getSession();
  if (session) return session;
  // Fallback placeholder only for unauthenticated renders before guard redirect
  return {
    id: "",
    role: "student",
    name: "Guest",
    email: "",
    mustChangePassword: false,
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: "",
    updatedAt: "",
  };
}

export function isAuthenticated(): boolean {
  const s = getSession();
  return Boolean(s && s.id);
}

export async function signIn(loginId: string, password: string): Promise<PublicUser> {
  const normalizedLoginId = loginId.trim();
  if (!normalizedLoginId || !password) {
    throw new AuthError("Validation", "ID or password is incorrect");
  }

  // Primary auth: verify against shared Neon Postgres via Nitro server
  if (isServerSyncEnabled()) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loginId: normalizedLoginId, password }),
    });
    if (res.ok) {
      const pubUser = (await res.json()) as PublicUser;
      saveSession(pubUser);
      void registerSession(pubUser.id);
      void pullFromServer();
      return pubUser;
    }
    let message = "ID or password is incorrect";
    try {
      const errBody = (await res.json()) as { statusMessage?: string; message?: string };
      message = errBody.statusMessage || errBody.message || message;
    } catch {
      // keep default message
    }
    if (res.status === 423) {
      throw new AuthError("Locked", message);
    }
    throw new AuthError("Validation", message);
  }

  // Local store path (used in unit tests without a running server)
  // First check if user exists and is locked.
  // Look up by email (case-insensitive) or by user id (exact match) so that
  // counselors and admins can sign in with their counselor/admin ID.
  const usersList = await readCollection("users");
  const normalizedEmail = normalizedLoginId.toLowerCase();
  const target = usersList.find(
    (u) => u.email.toLowerCase() === normalizedEmail || u.id === normalizedLoginId
  );
  if (!target) {
    throw new AuthError("Validation", "ID or password is incorrect");
  }

  const now = Date.now();
  if (target.lockedUntil) {
    const lockEnd = new Date(target.lockedUntil).getTime();
    if (lockEnd > now) {
      const remainingSec = Math.ceil((lockEnd - now) / 1000);
      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      throw new AuthError(
        "Locked",
        `Account is temporarily locked. Try again in ${mins}m ${secs}s.`
      );
    }
  }

  if (!target.passwordHash) {
    throw new AuthError(
      "Validation",
      target.role === "student"
        ? "This student account uses Google sign-in (@tkmce.ac.in). Use 'Continue with Google' to sign in."
        : "No password is set for this account. Ask the admin to reset it."
    );
  }

  const valid = await verifyPassword(password, target.salt, target.passwordHash);

  const pubUser = await withTransaction(["users", "audit"], async (draft) => {
    const user = draft.users.find((u) => u.id === target.id);
    if (!user) {
      throw new AuthError("Validation", "ID or password is incorrect");
    }

    const nowIso = new Date().toISOString();

    if (!valid) {
      user.failedAttempts = (user.failedAttempts || 0) + 1;
      user.updatedAt = nowIso;
      if (user.failedAttempts >= MAX_ATTEMPTS) {
        user.lockedUntil = new Date(Date.now() + LOCKOUT_MS).toISOString();
      }
      draft.audit.push({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actorId: user.id,
        action: "sign_in_failed",
        entityType: "user",
        entityId: user.id,
        at: nowIso,
      });
      return null;
    }

    user.failedAttempts = 0;
    user.lockedUntil = null;
    user.updatedAt = nowIso;

    draft.audit.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorId: user.id,
      action: "sign_in_success",
      entityType: "user",
      entityId: user.id,
      at: nowIso,
    });

    return toPublicUser(user);
  });

  if (!pubUser) {
    // Re-check if just locked
    const updatedUsers = await readCollection("users");
    const updated = updatedUsers.find((u) => u.id === target.id);
    if (updated?.lockedUntil && new Date(updated.lockedUntil).getTime() > Date.now()) {
      throw new AuthError(
        "Locked",
        "Too many failed attempts. Account locked for 5 minutes."
      );
    }
    throw new AuthError("Validation", "ID or password is incorrect");
  }

  saveSession(pubUser);
  void registerSession(pubUser.id);
  return pubUser;
}

export async function changePassword(userId: string, newPassword: string): Promise<PublicUser> {
  if (newPassword.length < 8) {
    throw new AuthError("Validation", "Password must be at least 8 characters long.");
  }

  if (isServerSyncEnabled()) {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, newPassword }),
    });
    if (!res.ok) {
      let message = "Failed to change password.";
      try {
        const errBody = (await res.json()) as { statusMessage?: string; message?: string };
        message = errBody.statusMessage || errBody.message || message;
      } catch {
        // keep default message
      }
      throw new AuthError("Validation", message);
    }
    const updatedPub = (await res.json()) as PublicUser;
    saveSession(updatedPub);
    void pullFromServer();
    return updatedPub;
  }

  const updatedPub = await withTransaction(["users", "audit"], async (draft) => {
    const user = draft.users.find((u) => u.id === userId);
    if (!user) {
      throw new AuthError("NotAuthorized", "User not found.");
    }
    const salt = generateSalt();
    const passwordHash = await hashPassword(newPassword, salt);
    const nowIso = new Date().toISOString();
    user.salt = salt;
    user.passwordHash = passwordHash;
    user.mustChangePassword = false;
    user.updatedAt = nowIso;

    draft.audit.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorId: user.id,
      action: "password_changed",
      entityType: "user",
      entityId: user.id,
      at: nowIso,
    });

    return toPublicUser(user);
  });

  saveSession(updatedPub);
  return updatedPub;
}

export function signOut(): void {
  void unregisterSession();
  saveSession(null);
  if (typeof window !== "undefined" && window.sessionStorage) {
    window.sessionStorage.removeItem(PENDING_GOOGLE_KEY);
    window.sessionStorage.removeItem(OTP_STORAGE_KEY);
  }
  void supabase.auth.signOut().catch(() => {
    // Supabase sign-out unavailable; local session is already cleared.
  });
}

export function isAllowedCampusEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith(`@${ALLOWED_CAMPUS_DOMAIN}`) && normalized.indexOf("@") > 0;
}

export interface PendingGoogleProfile {
  id: string;
  email: string;
  firstname: string;
  lastname: string;
  avatarUrl?: string;
}

export function getPendingGoogleProfile(): PendingGoogleProfile | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  const raw = window.sessionStorage.getItem(PENDING_GOOGLE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingGoogleProfile;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<void> {
  const redirectTo = new URL("/auth/callback", window.location.origin).href;
  let error: { message?: string } | null = null;
  try {
    const result = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          hd: ALLOWED_CAMPUS_DOMAIN,
          prompt: "select_account",
        },
      },
    });
    error = result.error;
  } catch (err) {
    error = err instanceof Error ? { message: err.message } : { message: "Unknown error" };
  }

  if (error) {
    throw new AuthError("Validation", error.message || "Failed to start Google sign-in.");
  }
}

/**
 * Make sure a campus user who signed in with Google exists in the Neon server
 * and in the local store. The admin portal, audit log and permission checks
 * read from these stores, so the user must be present there too.
 */
async function syncCampusUserWithServerAndLocal(
  existing: PublicUser,
  authUserId: string
): Promise<PublicUser> {
  const email = existing.email.trim().toLowerCase();
  const nameParts = (existing.name || "").trim().split(/\s+/).filter(Boolean);
  const firstname = (existing.firstname || nameParts[0] || email.split("@")[0]).trim();
  const lastname = (
    existing.lastname ||
    (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "Student")
  ).trim();
  const year = existing.year ?? 1;
  const semester = existing.semester ?? 1;
  const batch = (existing.batch || existing.department || "General").trim();
  const avatarUrl = existing.avatarUrl;
  const targetId = existing.id || authUserId;

  let serverUser: PublicUser | null = null;
  if (isServerSyncEnabled()) {
    try {
      const res = await fetch("/api/auth/register-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: targetId,
          email,
          firstname,
          lastname,
          year,
          semester,
          batch,
          avatarUrl,
          action: "student_registered",
        }),
      });
      if (res.ok) {
        serverUser = (await res.json()) as PublicUser;
      }
    } catch (err) {
      console.warn("[auth] Server user sync failed:", err);
    }
  }

  // Keep the Supabase profile row in step for future Google lookups.
  try {
    await upsertStudentProfile({
      id: targetId,
      email,
      firstname,
      lastname,
      year,
      semester,
      batch,
      avatarUrl,
    });
  } catch (err) {
    console.warn("[auth] Supabase profile sync failed:", err);
  }

  const authoritative = serverUser || existing;
  const nowIso = new Date().toISOString();

  const localPub = await withTransaction(["users", "audit"], async (draft) => {
    let user = draft.users.find(
      (u) => u.id === authoritative.id || u.email.toLowerCase() === email
    );
    if (!user) {
      user = {
        id: authoritative.id,
        role: authoritative.role,
        name: authoritative.name || `${firstname} ${lastname}`.trim(),
        email,
        department: authoritative.department || `Batch ${batch} • Year ${year}`,
        firstname,
        lastname,
        year,
        semester,
        batch,
        registrationCompleted: true,
        avatarUrl,
        passwordHash: "",
        salt: "",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: authoritative.createdAt || nowIso,
        updatedAt: authoritative.updatedAt || nowIso,
      };
      draft.users.push(user);
    } else {
      if (serverUser && user.id !== serverUser.id) {
        user.id = serverUser.id;
      }
      user.registrationCompleted = true;
      if (!user.firstname) user.firstname = firstname;
      if (!user.lastname) user.lastname = lastname;
      if (!user.batch) user.batch = batch;
    }
    return toPublicUser(user);
  });

  if (isServerSyncEnabled()) {
    await pullFromServer();
  }

  return serverUser ?? localPub;
}

export async function handleGoogleAuthCallback(): Promise<{
  status: "authenticated" | "needs_registration";
  user?: PublicUser;
  profile?: PendingGoogleProfile;
}> {
  let sessionData: { session: { user: { id?: string; email?: string; user_metadata?: Record<string, unknown> } | null } | null } | null = null;
  let getSessionError: { message?: string } | null = null;
  try {
    const result = await supabase.auth.getSession();
    sessionData = result.data ?? null;
    getSessionError = result.error;
  } catch (err) {
    getSessionError = err instanceof Error ? { message: err.message } : { message: "Unknown error" };
  }
  if (getSessionError) {
    throw new AuthError("Validation", getSessionError.message);
  }

  const authUser = sessionData?.session?.user;
  if (!authUser || !authUser.email) {
    throw new AuthError("Validation", "No Google account session found. Please try signing in again.");
  }

  const email = authUser.email.trim().toLowerCase();
  if (!isAllowedCampusEmail(email)) {
    await supabase.auth.signOut().catch(() => {
      // Supabase sign-out unavailable; proceed to throw auth error.
    });
    throw new AuthError(
      "NotAuthorized",
      `Only @${ALLOWED_CAMPUS_DOMAIN} email addresses are allowed. Signed out of ${email}.`
    );
  }

  // Check if the user already exists. The Neon server and the local store are
  // the source of truth for users, so fall back to them when Supabase has no
  // profile row (for example after an OTP-only registration).
  let supabaseUser: PublicUser | null = null;
  try {
    supabaseUser = await findUserByIdOrEmail(authUser.id, email);
  } catch (err) {
    console.warn("[auth] Supabase user lookup failed:", err);
  }

  if (isServerSyncEnabled()) {
    await pullFromServer();
  }

  const storedUsers = await readCollection("users");
  const localMatch =
    storedUsers.find((u) => u.email.toLowerCase() === email) ||
    storedUsers.find((u) => u.id === authUser.id);
  const existingUser = localMatch ? toPublicUser(localMatch) : supabaseUser;

  if (
    existingUser &&
    (existingUser.registrationCompleted ||
      existingUser.role !== "student" ||
      Boolean(existingUser.batch || existingUser.firstname))
  ) {
    const syncedUser = await syncCampusUserWithServerAndLocal(existingUser, authUser.id);
    saveSession(syncedUser);
    return { status: "authenticated", user: syncedUser };
  }

  // Extract details from Google account metadata
  const meta = (authUser.user_metadata || {}) as Record<string, string | undefined>;
  const fullName: string = (meta.full_name || meta.name || "").trim();
  const parts = fullName ? fullName.split(/\s+/) : [];
  const firstname: string = meta.given_name || parts[0] || email.split("@")[0];
  const lastname: string = meta.family_name || (parts.length > 1 ? parts.slice(1).join(" ") : "");
  const avatarUrl: string | undefined = meta.avatar_url || meta.picture;

  const profile: PendingGoogleProfile = {
    id: authUser.id,
    email,
    firstname,
    lastname,
    avatarUrl,
  };

  if (typeof window !== "undefined" && window.sessionStorage) {
    window.sessionStorage.setItem(PENDING_GOOGLE_KEY, JSON.stringify(profile));
  }

  return { status: "needs_registration", profile };
}

export async function sendRegistrationOtp(
  email: string,
  firstname?: string
): Promise<{ devOtp?: string }> {
  const normalized = email.trim().toLowerCase();
  if (!isAllowedCampusEmail(normalized)) {
    throw new AuthError(
      "Validation",
      `Please enter a valid @${ALLOWED_CAMPUS_DOMAIN} email address.`
    );
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + OTP_EXPIRY_MS;

  if (typeof window !== "undefined" && window.sessionStorage) {
    window.sessionStorage.setItem(
      OTP_STORAGE_KEY,
      JSON.stringify({ email: normalized, otp, expiresAt })
    );
  }

  const result = await sendOtpEmail(normalized, otp, firstname);
  return result;
}

export function verifyRegistrationOtp(email: string, enteredOtp: string): boolean {
  const normalized = email.trim().toLowerCase();
  const cleanedOtp = enteredOtp.trim();
  if (!cleanedOtp || cleanedOtp.length !== 6) {
    throw new AuthError("Validation", "Please enter the 6-digit verification code.");
  }

  if (typeof window === "undefined" || !window.sessionStorage) {
    throw new AuthError("Validation", "Verification session unavailable.");
  }

  const raw = window.sessionStorage.getItem(OTP_STORAGE_KEY);
  if (!raw) {
    throw new AuthError("Validation", "No OTP requested. Please request a new verification code.");
  }

  let stored: { email: string; otp: string; expiresAt: number };
  try {
    stored = JSON.parse(raw);
  } catch {
    throw new AuthError("Validation", "Invalid OTP session. Please request a new code.");
  }

  if (stored.email !== normalized) {
    throw new AuthError("Validation", "OTP was issued for a different email address.");
  }

  if (Date.now() > stored.expiresAt) {
    window.sessionStorage.removeItem(OTP_STORAGE_KEY);
    throw new AuthError("Validation", "Verification code has expired. Please request a new one.");
  }

  if (stored.otp !== cleanedOtp) {
    throw new AuthError("Validation", "Incorrect verification code. Please check and try again.");
  }

  window.sessionStorage.removeItem(OTP_STORAGE_KEY);
  return true;
}

export async function completeStudentRegistration(params: {
  email: string;
  firstname: string;
  lastname: string;
  year: number;
  semester: number;
  batch: string;
  avatarUrl?: string;
}): Promise<PublicUser> {
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!isAllowedCampusEmail(normalizedEmail)) {
    throw new AuthError(
      "Validation",
      `Only @${ALLOWED_CAMPUS_DOMAIN} email addresses are allowed.`
    );
  }

  const pending = getPendingGoogleProfile();
  const avatarUrl = params.avatarUrl || pending?.avatarUrl;

  const nowIso = new Date().toISOString();
  const fullName = `${params.firstname.trim()} ${params.lastname.trim()}`.trim();

  const localUserId =
    pending?.id ||
    (typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `student-${Date.now()}`);

  // Attempt Supabase sync as a secondary operation; local store is authoritative
  let sessionData: { session: { user: { id: string } | null } | null } | null = null;
  try {
    const result = await supabase.auth.getSession();
    sessionData = result.data ?? null;
  } catch {
    // Supabase unavailable; local store will be used.
  }
  const userId =
    sessionData?.session?.user?.id || localUserId;

  try {
    await upsertStudentProfile({
      id: userId,
      email: normalizedEmail,
      firstname: params.firstname,
      lastname: params.lastname,
      year: params.year,
      semester: params.semester,
      batch: params.batch,
      avatarUrl,
    });
  } catch (err) {
    console.warn("[auth] Supabase profile save failed, using local store record:", err);
  }

  let neonUser: PublicUser | null = null;
  if (isServerSyncEnabled()) {
    try {
      const res = await fetch("/api/auth/register-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userId,
          email: normalizedEmail,
          firstname: params.firstname,
          lastname: params.lastname,
          year: params.year,
          semester: params.semester,
          batch: params.batch,
          avatarUrl,
          action: "student_registered",
        }),
      });
      if (res.ok) {
        neonUser = (await res.json()) as PublicUser;
      } else {
        console.warn("[auth] Neon student registration failed with status", res.status);
      }
    } catch (err) {
      console.warn("[auth] Neon student registration failed:", err);
    }
  }

  // Prefer the server user id so the session, local store and Neon row agree.
  const effectiveUserId = neonUser?.id || userId;

  // Persist to local store last so the write is definitive and cannot be
  // overwritten by any subsequent Supabase client side effects.
  const finalUser = await withTransaction(["users", "audit"], async (draft) => {
    let user = draft.users.find(
      (u) => u.id === effectiveUserId || u.email.toLowerCase() === normalizedEmail
    );
    if (user && user.id !== effectiveUserId) {
      user.id = effectiveUserId;
    }
    if (!user) {
      user = {
        id: effectiveUserId,
        role: "student",
        name: fullName,
        email: normalizedEmail,
        department: `Batch ${params.batch.trim()} • Year ${params.year}`,
        firstname: params.firstname.trim(),
        lastname: params.lastname.trim(),
        year: params.year,
        semester: params.semester,
        batch: params.batch.trim(),
        registrationCompleted: true,
        avatarUrl,
        passwordHash: "",
        salt: "",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      draft.users.push(user);
    } else {
      user.name = fullName;
      user.firstname = params.firstname.trim();
      user.lastname = params.lastname.trim();
      user.year = params.year;
      user.semester = params.semester;
      user.batch = params.batch.trim();
      user.department = `Batch ${params.batch.trim()} • Year ${params.year}`;
      user.registrationCompleted = true;
      user.avatarUrl = avatarUrl;
      user.updatedAt = nowIso;
    }

    draft.audit.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorId: user.id,
      action: "student_registered",
      entityType: "user",
      entityId: user.id,
      at: nowIso,
    });

    return toPublicUser(user);
  });

  const resolvedUser = neonUser ?? finalUser;

  saveSession(resolvedUser);
  if (typeof window !== "undefined" && window.sessionStorage) {
    window.sessionStorage.removeItem(PENDING_GOOGLE_KEY);
  }
  return resolvedUser;
}

export async function updateStudentProfile(params: {
  userId: string;
  email: string;
  firstname: string;
  lastname: string;
  year: number;
  semester: number;
  batch: string;
  avatarUrl?: string;
}): Promise<PublicUser> {
  if (!params.firstname.trim() || !params.lastname.trim()) {
    throw new AuthError("Validation", "First name and last name are required.");
  }
  if (!params.batch.trim()) {
    throw new AuthError("Validation", "Batch is required.");
  }

  let neonUser: PublicUser | null = null;
  if (isServerSyncEnabled()) {
    try {
      const res = await fetch("/api/auth/register-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: params.userId,
          email: params.email,
          firstname: params.firstname,
          lastname: params.lastname,
          year: params.year,
          semester: params.semester,
          batch: params.batch,
          avatarUrl: params.avatarUrl,
          action: "student_profile_updated",
        }),
      });
      if (res.ok) {
        neonUser = (await res.json()) as PublicUser;
        void pullFromServer();
      }
    } catch (err) {
      console.warn("[auth] Neon profile update failed:", err);
    }
  }

  let savedUser: PublicUser | null = null;
  try {
    savedUser = await upsertStudentProfile({
      id: params.userId,
      email: params.email,
      firstname: params.firstname,
      lastname: params.lastname,
      year: params.year,
      semester: params.semester,
      batch: params.batch,
      avatarUrl: params.avatarUrl,
    });
  } catch (err) {
    console.warn("[auth] Supabase profile update failed, falling back to local store:", err);
  }

  const nowIso = new Date().toISOString();
  const fullName = `${params.firstname.trim()} ${params.lastname.trim()}`.trim();

  const localPub = await withTransaction(["users", "audit"], async (draft) => {
    const user = draft.users.find(
      (u) => u.id === params.userId || u.email.toLowerCase() === params.email.trim().toLowerCase()
    );
    if (!user) {
      const created: User = {
        id: params.userId,
        role: "student",
        name: fullName,
        email: params.email.trim().toLowerCase(),
        department: `Batch ${params.batch.trim()} • Year ${params.year}`,
        firstname: params.firstname.trim(),
        lastname: params.lastname.trim(),
        year: params.year,
        semester: params.semester,
        batch: params.batch.trim(),
        registrationCompleted: true,
        avatarUrl: params.avatarUrl,
        passwordHash: "",
        salt: "",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      draft.users.push(created);
      return toPublicUser(created);
    }

    user.name = fullName;
    user.firstname = params.firstname.trim();
    user.lastname = params.lastname.trim();
    user.year = params.year;
    user.semester = params.semester;
    user.batch = params.batch.trim();
    user.department = `Batch ${params.batch.trim()} • Year ${params.year}`;
    user.registrationCompleted = true;
    user.updatedAt = nowIso;

    draft.audit.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorId: user.id,
      action: "student_profile_updated",
      entityType: "user",
      entityId: user.id,
      at: nowIso,
    });

    return toPublicUser(user);
  });

  const finalUser = neonUser || savedUser || localPub;
  saveSession(finalUser);
  return finalUser;
}
