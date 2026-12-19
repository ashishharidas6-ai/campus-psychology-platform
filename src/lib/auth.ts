import { currentUser, users, type User, type UserRole } from "@/data/sampleData";

export type { User, UserRole };

const STORAGE_KEY = "campus_psych_demo_role";

let simulatedUser: User = loadInitialUser();

function loadInitialUser(): User {
  if (typeof window === "undefined") {
    return { ...currentUser };
  }
  const savedRole = window.localStorage.getItem(STORAGE_KEY) as UserRole | null;
  if (savedRole) {
    const matched = users.find((u) => u.role === savedRole);
    if (matched) return { ...matched };
  }
  return { ...currentUser };
}

export function getCurrentUser(): User {
  return simulatedUser;
}

export function signOut(): void {
  const defaultStudent = users.find((u) => u.role === "student") ?? currentUser;
  simulatedUser = { ...defaultStudent };
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export function setRole(role: UserRole): User {
  const user = users.find((u) => u.role === role);
  if (user) {
    simulatedUser = { ...user };
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, role);
    }
  }
  return simulatedUser;
}

export function isAuthenticated(): boolean {
  return true;
}
