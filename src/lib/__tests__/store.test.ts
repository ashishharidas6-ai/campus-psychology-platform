import { beforeEach, describe, expect, it } from "vitest";
import {
  StoreConflictError,
  StoreQuotaError,
  ensureStoreReady,
  readCollection,
  resetDemoStore,
  withTransaction,
} from "@/lib/store";

describe("store transactions and persistence", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("seeds all required collections and schema version 2", async () => {
    await ensureStoreReady();
    expect(localStorage.getItem("campus_care_v2_schema_version")).toBe("2");
    const users = await readCollection("users");
    const slots = await readCollection("slots");
    const resources = await readCollection("resources");
    expect(users.length).toBeGreaterThanOrEqual(5);
    expect(slots.length).toBeGreaterThanOrEqual(5);
    expect(resources.length).toBeGreaterThanOrEqual(3);
  });

  it("commits updates atomically and increments tx_version", async () => {
    const initialTx = Number(localStorage.getItem("campus_care_v2_tx_version"));
    await withTransaction(["audit"], (draft) => {
      draft.audit.push({
        id: "audit-test-1",
        actorId: "user-1",
        action: "test_action",
        entityType: "test",
        entityId: "1",
        at: new Date().toISOString(),
      });
    });

    const audit = await readCollection("audit");
    expect(audit.some((a) => a.id === "audit-test-1")).toBe(true);
    expect(Number(localStorage.getItem("campus_care_v2_tx_version"))).toBe(initialTx + 1);
  });

  it("retries once on tx_version mismatch and throws StoreConflictError on persistent conflict", async () => {
    let calls = 0;
    await expect(
      withTransaction(["audit"], (draft) => {
        calls++;
        // Simulate another tab mutating tx_version mid-transaction on every attempt
        const current = Number(localStorage.getItem("campus_care_v2_tx_version") || "1");
        localStorage.setItem("campus_care_v2_tx_version", String(current + 1));
        draft.audit.push({
          id: `audit-conflict-${calls}`,
          actorId: "user-1",
          action: "conflict_test",
          entityType: "test",
          entityId: "1",
          at: new Date().toISOString(),
        });
      })
    ).rejects.toThrow(StoreConflictError);

    expect(calls).toBe(2);
  });

  it("throws StoreQuotaError when serialized collection size exceeds 4 MB", async () => {
    const oversizedText = "x".repeat(2_200_000); // > 4MB in UTF-16 bytes
    await expect(
      withTransaction(["audit"], (draft) => {
        draft.audit.push({
          id: "audit-huge",
          actorId: "user-1",
          action: oversizedText,
          entityType: "test",
          entityId: "1",
          at: new Date().toISOString(),
        });
      })
    ).rejects.toThrow(StoreQuotaError);
  });
});
