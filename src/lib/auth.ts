import { currentUser, users, type User, type UserRole } from "@/data/sampleData";

// Stub authentication - no real auth, all demo/simulated
let simulatedUser: User = { ...currentUser };

export type { UserRole };

export function getCurrentUser(): User {
  return simulatedUser;
}

export function signOut(): void {
  // Stub sign out - reset to default student
  simulatedUser = { ...users.find((u) => u.role === "student")! };
}

export function setRole(role: UserRole): void {
  const user = users.find((u) => u.role === role);
  if (user) {
    simulatedUser = { ...user };
  }
}

export function isAuthenticated(): boolean {
  return true; // Always authenticated in demo mode
}