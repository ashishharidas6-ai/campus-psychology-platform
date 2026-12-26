import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock the Supabase client before importing the module under test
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
              "cannot add `postgres_changes` callbacks for realtime:conversations:all after `subscribe()`"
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

import { subscribeToRealtimeConversations } from "@/lib/supabaseApi";

describe("subscribeToRealtimeConversations across route changes", () => {
  beforeEach(() => {
    channelSubscriptions.clear();
  });

  it("allows multiple subscriptions without throwing 'after subscribe()' error", () => {
    // Simulate navigating between routes, which causes the AppShell useEffect
    // to re-run and call subscribeToRealtimeConversations again
    const unsub1 = subscribeToRealtimeConversations(() => {});
    expect(() => unsub1()).not.toThrow();

    // Second subscription (simulating a route change)
    const unsub2 = subscribeToRealtimeConversations(() => {});
    expect(() => unsub2()).not.toThrow();

    // Third subscription
    const unsub3 = subscribeToRealtimeConversations(() => {});
    expect(() => unsub3()).not.toThrow();

    // Clean up all
    unsub1();
    unsub2();
    unsub3();
  });

  it("creates a unique channel for each subscription", () => {
    const unsub1 = subscribeToRealtimeConversations(() => {});
    const unsub2 = subscribeToRealtimeConversations(() => {});

    // Each call should have created a distinct channel name
    const channelNames = Array.from(channelSubscriptions.keys());
    expect(channelNames).toHaveLength(2);
    expect(channelNames[0]).not.toBe(channelNames[1]);
    expect(channelNames[0]).toMatch(/^conversations:all:/);
    expect(channelNames[1]).toMatch(/^conversations:all:/);

    unsub1();
    unsub2();
  });
});
