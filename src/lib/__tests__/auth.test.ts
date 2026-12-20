import { beforeEach, describe, expect, it } from "vitest";
import { AuthError, changePassword, getSession, signIn, signOut } from "@/lib/auth";
import { generateSalt, hashPassword, verifyPassword } from "@/lib/crypto";
import { readCollection, resetDemoStore } from "@/lib/store";

describe("authentication, PBKDF2 hashing, and lockout", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("hashes and verifies passwords with PBKDF2-SHA256", async () => {
    const salt = generateSalt();
    const hash = await hashPassword("MySecurePass123!", salt);
    expect(hash).toHaveLength(64);
    expect(await verifyPassword("MySecurePass123!", salt, hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", salt, hash)).toBe(false);
  });

  it("signs in a seeded user and omits sensitive fields from session", async () => {
    const user = await signIn("student@springfield.edu", "password123");
    expect(user.email).toBe("student@springfield.edu");
    expect(user.role).toBe("student");
    expect((user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
    expect((user as unknown as Record<string, unknown>).salt).toBeUndefined();

    const session = getSession();
    expect(session?.id).toBe(user.id);

    signOut();
    expect(getSession()).toBeNull();
  });

  it("locks account for 5 minutes after 5 failed sign-in attempts", async () => {
    for (let i = 0; i < 4; i++) {
      await expect(signIn("student@springfield.edu", "wrong-pass")).rejects.toThrow(
        "Email or password is incorrect"
      );
    }

    // 5th attempt triggers lockout
    await expect(signIn("student@springfield.edu", "wrong-pass")).rejects.toMatchObject({
      code: "Locked",
    });

    // Subsequent attempt even with the right password is rejected as Locked
    await expect(signIn("student@springfield.edu", "password123")).rejects.toBeInstanceOf(
      AuthError
    );
    await expect(signIn("student@springfield.edu", "password123")).rejects.toMatchObject({
      code: "Locked",
    });

    const users = await readCollection("users");
    const student = users.find((u) => u.email === "student@springfield.edu");
    expect(student?.failedAttempts).toBe(5);
    expect(student?.lockedUntil).not.toBeNull();
  });

  it("allows changing password and signing in with the new password", async () => {
    const user = await signIn("student@springfield.edu", "password123");
    await changePassword(user.id, "NewStrongPass99!");
    signOut();

    await expect(signIn("student@springfield.edu", "password123")).rejects.toThrow(
      "Email or password is incorrect"
    );
    const updatedUser = await signIn("student@springfield.edu", "NewStrongPass99!");
    expect(updatedUser.id).toBe(user.id);
  });
});
