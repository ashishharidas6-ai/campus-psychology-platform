import { beforeEach, describe, expect, it } from "vitest";
import {
  StoreConflictError,
  StoreQuotaError,
  ensureStoreReady,
  readCollection,
  resetDemoStore,
  withTransaction,
} from "@/lib/store";
import { PERMANENT_ADMIN_ID, PERMANENT_ADMIN_USER_ID } from "@/data/sampleData";

describe("store transactions and persistence", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("seeds schema version 3 with only the permanent admin account", async () => {
    await ensureStoreReady();
    expect(localStorage.getItem("campus_care_v2_schema_version")).toBe("3");
    const users = await readCollection("users");
    const slots = await readCollection("slots");
    const resources = await readCollection("resources");
    const roster = await readCollection("roster");
    expect(users).toHaveLength(1);
    expect(users[0]?.id).toBe(PERMANENT_ADMIN_USER_ID);
    expect(users[0]?.role).toBe("admin");
    expect(slots).toHaveLength(0);
    expect(resources).toHaveLength(0);
    expect(roster).toHaveLength(0);
  });

  it("commits updates atomically and increments tx_version", async () => {
    const initialTx = Number(localStorage.getItem("campus_care_v2_tx_version"));
    await withTransaction(["audit"], (draft) => {
      draft.audit.push({
        id: "audit-test-1",
        actorId: PERMANENT_ADMIN_ID,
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
          actorId: PERMANENT_ADMIN_ID,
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
          actorId: PERMANENT_ADMIN_ID,
          action: oversizedText,
          entityType: "test",
          entityId: "1",
          at: new Date().toISOString(),
        });
      })
    ).rejects.toThrow(StoreQuotaError);
  });
});
