import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import {
  subscribeToStore,
  consumeReseededNotice,
  resetDemoStore,
  ensureStoreReady,
  readCollection,
  withTransaction,
} from "@/lib/store";

describe("subscribeToStore", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("subscribes and receives broadcast updates when store changes", async () => {
    await resetDemoStore();

    const listener = vi.fn();
    const unsubscribe = subscribeToStore(listener);

    expect(listener).not.toHaveBeenCalled();

    await withTransaction(["audit"], (draft) => {
      draft.audit.push({
        id: "sub-test-1",
        actorId: "admin-1",
        action: "test_subscribe",
        entityType: "test",
        entityId: "1",
        at: new Date().toISOString(),
      });
    });

    expect(listener).toHaveBeenCalledWith(["audit"]);

    unsubscribe();
  });

  it("does not call listener after unsubscribe", async () => {
    await resetDemoStore();

    const listener = vi.fn();
    const unsubscribe = subscribeToStore(listener);
    unsubscribe();

    await withTransaction(["audit"], (draft) => {
      draft.audit.push({
        id: "sub-test-2",
        actorId: "admin-1",
        action: "test_unsubscribe",
        entityType: "test",
        entityId: "1",
        at: new Date().toISOString(),
      });
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it("receives multiple collection names in a single broadcast", async () => {
    await resetDemoStore();

    const listener = vi.fn();
    const unsubscribe = subscribeToStore(listener);

    await withTransaction(["users", "slots"], (draft) => {
      draft.users.push({
        id: "sub-user-1",
        role: "student",
        name: "Sub User",
        email: "sub@test.ac.in",
        passwordHash: "hash",
        salt: "salt",
        mustChangePassword: false,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      draft.slots.push({
        id: "sub-slot-1",
        counselorId: "admin-1",
        counselorName: "Admin",
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 3600000).toISOString(),
        status: "open",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    expect(listener).toHaveBeenCalledWith(["users", "slots"]);
    unsubscribe();
  });

  it("works via window event when BroadcastChannel is unavailable", async () => {
    const originalBC = globalThis.BroadcastChannel;
    (globalThis as any).BroadcastChannel = undefined;

    await resetDemoStore();

    const listener = vi.fn();
    const unsubscribe = subscribeToStore(listener);

    await withTransaction(["audit"], (draft) => {
      draft.audit.push({
        id: "sub-test-3",
        actorId: "admin-1",
        action: "test_no_bc",
        entityType: "test",
        entityId: "1",
        at: new Date().toISOString(),
      });
    });

    expect(listener).toHaveBeenCalledWith(["audit"]);
    unsubscribe();

    (globalThis as any).BroadcastChannel = originalBC;
  });

  it("returns an unsubscribe function that removes both listeners", () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    const unsubscribe = subscribeToStore(() => {});
    expect(addSpy).toHaveBeenCalledWith("campus_care_store_updated", expect.any(Function));

    unsubscribe();
    expect(removeSpy).toHaveBeenCalledWith("campus_care_store_updated", expect.any(Function));
  });
});

describe("consumeReseededNotice", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("returns false when no reseed has occurred", () => {
    expect(consumeReseededNotice()).toBe(false);
    expect(consumeReseededNotice()).toBe(false); // consumed, stays false
  });

  it("returns true after a reseed with previous session, then false on subsequent calls", async () => {
    const first = consumeReseededNotice();
    expect(first).toBe(false);

    // Simulate previous session flag
    sessionStorage.setItem("campus_care_v2_session", "1");
    await resetDemoStore();

    const second = consumeReseededNotice();
    expect(second).toBe(true);

    // Consumed
    const third = consumeReseededNotice();
    expect(third).toBe(false);
  });

  it("returns false when reseed happens without previous session", async () => {
    await resetDemoStore();

    const result = consumeReseededNotice();
    expect(result).toBe(false);
  });
});
