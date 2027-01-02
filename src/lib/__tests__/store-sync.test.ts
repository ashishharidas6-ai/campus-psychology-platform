import { beforeEach, describe, expect, it } from "vitest";
import {
  applyRemoteSnapshot,
  readCollection,
  resetDemoStore,
  withTransaction,
} from "@/lib/store";

const serverEarly = "2027-01-02T00:00:00.000Z";
const serverLater = "2027-01-02T00:05:00.000Z";
const clientAhead = "2030-01-01T00:00:00.000Z";

const baseSlot = {
  id: "slot-sync-1",
  counselorId: "counselor-sync-1",
  counselorName: "Sync Counselor",
  startsAt: "2027-01-05T04:30:00.000Z",
  endsAt: "2027-01-05T05:00:00.000Z",
  status: "open" as const,
  createdAt: serverEarly,
  updatedAt: serverEarly,
};

const baseRosterEntry = {
  id: "roster-sync-1",
  counselorId: "counselor-sync-1",
  name: "Sync Counselor",
  phone: "+91 90000 00000",
  onDuty: true,
  createdAt: serverEarly,
  updatedAt: serverEarly,
};

describe("store sync merge rules", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await resetDemoStore();
  });

  it("removes a record locally when another device deletes it on the server", async () => {
    await applyRemoteSnapshot({ roster: [baseRosterEntry] });
    expect(await readCollection("roster")).toHaveLength(1);

    // Snapshot from the server after another device removed the roster entry.
    await applyRemoteSnapshot({ roster: [] });

    expect(await readCollection("roster")).toHaveLength(0);
  });

  it("keeps a pending local change until the server snapshot confirms it", async () => {
    await applyRemoteSnapshot({ slots: [] });

    const newSlot = { ...baseSlot, createdAt: clientAhead, updatedAt: clientAhead };
    await withTransaction(["slots"], (draft) => {
      draft.slots.push(newSlot);
    });

    // Server has not received the new slot yet.
    await applyRemoteSnapshot({ slots: [] });
    expect(await readCollection("slots")).toHaveLength(1);
    expect((await readCollection("slots"))[0]?.id).toBe(newSlot.id);

    // Server confirms the slot using its own clock, which is behind the device clock.
    await applyRemoteSnapshot({
      slots: [{ ...baseSlot, createdAt: serverLater, updatedAt: serverLater }],
    });
    expect(await readCollection("slots")).toHaveLength(1);

    // Once confirmed, a later server delete removes the slot locally.
    await applyRemoteSnapshot({ slots: [] });
    expect(await readCollection("slots")).toHaveLength(0);
  });

  it("does not let a stale snapshot overwrite a pending local change", async () => {
    await applyRemoteSnapshot({ slots: [{ ...baseSlot, status: "open" }] });

    // Local close with a device clock ahead of the server clock.
    await withTransaction(["slots"], (draft) => {
      draft.slots[0].status = "closed";
      draft.slots[0].updatedAt = clientAhead;
    });

    // A snapshot that still shows the old open copy must not win.
    await applyRemoteSnapshot({ slots: [{ ...baseSlot, status: "open" }] });
    expect((await readCollection("slots"))[0]?.status).toBe("closed");

    // The server confirms the close with its own timestamp.
    await applyRemoteSnapshot({
      slots: [{ ...baseSlot, status: "closed", updatedAt: serverLater }],
    });
    expect((await readCollection("slots"))[0]?.status).toBe("closed");

    // A later server update from another device wins even though its timestamp
    // is below the device's skewed clock, because the pending marker is cleared.
    await applyRemoteSnapshot({
      slots: [{ ...baseSlot, status: "open", updatedAt: "2027-01-02T00:06:00.000Z" }],
    });
    const slots = await readCollection("slots");
    expect(slots[0]?.status).toBe("open");
    expect(slots[0]?.updatedAt).toBe("2027-01-02T00:06:00.000Z");
  });
});
