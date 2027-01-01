import { beforeEach, describe, expect, it } from "vitest";
import {
  AuthError,
  changePassword,
  completeStudentRegistration,
  getSession,
  signIn,
  signOut,
} from "@/lib/auth";
import { generateSalt, hashPassword, verifyPassword } from "@/lib/crypto";
import { readCollection, resetDemoStore, withTransaction } from "@/lib/store";

const TEST_STUDENT_EMAIL = "student@tkmce.ac.in";
const TEST_STUDENT_PASSWORD = "password123";

async function seedTestStudent() {
  const salt = generateSalt();
  const passwordHash = await hashPassword(TEST_STUDENT_PASSWORD, salt);
  const nowIso = new Date().toISOString();

  await withTransaction(["users"], (draft) => {
    draft.users.push({
      id: "test-student-1",
      role: "student",
      name: "Test Student",
      email: TEST_STUDENT_EMAIL,
      passwordHash,
      salt,
      mustChangePassword: false,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });
}

describe("authentication, PBKDF2 hashing, and lockout", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
    await seedTestStudent();
  });

  it("hashes and verifies passwords with PBKDF2-SHA256", async () => {
    const salt = generateSalt();
    const hash = await hashPassword("MySecurePass123!", salt);
    expect(hash).toHaveLength(64);
    expect(await verifyPassword("MySecurePass123!", salt, hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", salt, hash)).toBe(false);
  });

  it("signs in a user and omits sensitive fields from session", async () => {
    const user = await signIn(TEST_STUDENT_EMAIL, TEST_STUDENT_PASSWORD, "student");
    expect(user.email).toBe(TEST_STUDENT_EMAIL);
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
      await expect(
        signIn(TEST_STUDENT_EMAIL, "wrong-pass", "student")
      ).rejects.toThrow("ID or password is incorrect");
    }

    // 5th attempt triggers lockout
    await expect(
      signIn(TEST_STUDENT_EMAIL, "wrong-pass", "student")
    ).rejects.toMatchObject({
      code: "Locked",
    });

    // Subsequent attempt even with the right password is rejected as Locked
    await expect(
      signIn(TEST_STUDENT_EMAIL, TEST_STUDENT_PASSWORD, "student")
    ).rejects.toBeInstanceOf(AuthError);
    await expect(
      signIn(TEST_STUDENT_EMAIL, TEST_STUDENT_PASSWORD, "student")
    ).rejects.toMatchObject({
      code: "Locked",
    });

    const users = await readCollection("users");
    const student = users.find((u) => u.email === TEST_STUDENT_EMAIL);
    expect(student?.failedAttempts).toBe(5);
    expect(student?.lockedUntil).not.toBeNull();
  });

  it("allows changing password and signing in with the new password", async () => {
    const user = await signIn(TEST_STUDENT_EMAIL, TEST_STUDENT_PASSWORD, "student");
    await changePassword(user.id, "NewStrongPass99!");
    signOut();

    await expect(
      signIn(TEST_STUDENT_EMAIL, TEST_STUDENT_PASSWORD, "student")
    ).rejects.toThrow("ID or password is incorrect");
    const updatedUser = await signIn(
      TEST_STUDENT_EMAIL,
      "NewStrongPass99!",
      "student"
    );
    expect(updatedUser.id).toBe(user.id);
  });
});

describe("completeStudentRegistration", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("persists to local store when Supabase fails and saves the session", async () => {
    const user = await completeStudentRegistration({
      email: "newstudent@tkmce.ac.in",
      firstname: "New",
      lastname: "Student",
      year: 2,
      semester: 3,
      batch: "CSE-A",
    });

    expect(user.email).toBe("newstudent@tkmce.ac.in");
    expect(user.role).toBe("student");
    expect(user.registrationCompleted).toBe(true);
    expect(user.name).toBe("New Student");

    // Session is saved after successful registration
    const session = getSession();
    expect(session?.id).toBe(user.id);
    expect(session?.email).toBe("newstudent@tkmce.ac.in");

    // Newly registered user is findable via local store
    const users = await readCollection("users");
    const registered = users.find((u) => u.email === "newstudent@tkmce.ac.in");
    expect(registered).toBeDefined();
    expect(registered?.registrationCompleted).toBe(true);
    expect(registered?.role).toBe("student");
  });

  it("re-registering an existing email updates the local store record", async () => {
    await completeStudentRegistration({
      email: "existing@tkmce.ac.in",
      firstname: "First",
      lastname: "Last",
      year: 1,
      semester: 1,
      batch: "ECE-B",
    });

    const updated = await completeStudentRegistration({
      email: "existing@tkmce.ac.in",
      firstname: "Updated",
      lastname: "Name",
      year: 3,
      semester: 5,
      batch: "CSE-A",
    });

    expect(updated.firstname).toBe("Updated");
    expect(updated.year).toBe(3);

    const users = await readCollection("users");
    const matches = users.filter((u) => u.email === "existing@tkmce.ac.in");
    expect(matches).toHaveLength(1);
    expect(matches[0]?.firstname).toBe("Updated");
  });
});
