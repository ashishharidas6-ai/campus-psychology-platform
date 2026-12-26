import { beforeEach, describe, expect, it, vi } from "vitest";

const channelSubscriptions = new Map<string, { subscribed: boolean }>();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel(name: string) {
      if (!channelSubscriptions.has(name)) {
        channelSubscriptions.set(name, { subscribed: false });
      }
      const entry = channelSubscriptions.get(name)!;
      return {
        on() {
          if (entry.subscribed) {
            throw new Error(
              `cannot add postgres_changes callbacks for ${name} after subscribe()`
            );
          }
          return this;
        },
        subscribe() {
          entry.subscribed = true;
          return this;
        },
      };
    },
    removeChannel() {},
  },
}));

import { subscribeToRealtimeNotifications } from "@/lib/supabaseApi";

describe("subscribeToRealtimeNotifications", () => {
  beforeEach(() => {
    channelSubscriptions.clear();
  });

  it("creates a unique channel per subscription for the same user", () => {
    const unsub1 = subscribeToRealtimeNotifications("user-1", () => {});
    const unsub2 = subscribeToRealtimeNotifications("user-1", () => {});

    const channelNames = Array.from(channelSubscriptions.keys());
    expect(channelNames).toHaveLength(2);
    expect(channelNames[0]).not.toBe(channelNames[1]);
    expect(channelNames[0]).toMatch(/^notifications:user:user-1:/);
    expect(channelNames[1]).toMatch(/^notifications:user:user-1:/);

    unsub1();
    unsub2();
  });
});
