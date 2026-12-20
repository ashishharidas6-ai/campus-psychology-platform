import type { PublicUser, User, UserRole } from "@/data/sampleData";
import { generateSalt, hashPassword, verifyPassword } from "@/lib/crypto";
import { readCollection, withTransaction } from "@/lib/store";

export type { PublicUser, User, UserRole };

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

export async function signIn(email: string, password: string): Promise<PublicUser> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    throw new AuthError("Validation", "Email or password is incorrect");
  }

  // First check if user exists and is locked
  const usersList = await readCollection("users");
  const target = usersList.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!target) {
    throw new AuthError("Validation", "Email or password is incorrect");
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

  const valid = await verifyPassword(password, target.salt, target.passwordHash);

  const pubUser = await withTransaction(["users", "audit"], async (draft) => {
    const user = draft.users.find((u) => u.id === target.id);
    if (!user) {
      throw new AuthError("Validation", "Email or password is incorrect");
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
    throw new AuthError("Validation", "Email or password is incorrect");
  }

  saveSession(pubUser);
  return pubUser;
}

export async function changePassword(userId: string, newPassword: string): Promise<PublicUser> {
  if (newPassword.length < 8) {
    throw new AuthError("Validation", "Password must be at least 8 characters long.");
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
  saveSession(null);
}
