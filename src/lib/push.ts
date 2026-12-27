import { supabase } from "@/integrations/supabase/client";

const PUSH_SUBSCRIPTIONS_TABLE = "push_subscriptions";

export async function subscribeToPush(subscription: PushSubscription): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    // Store locally and sync on next login
    if (typeof window !== "undefined" && window.sessionStorage) {
      const existing = window.sessionStorage.getItem("campus_care_pending_push");
      const pending: any[] = existing ? JSON.parse(existing) : [];
      if (!pending.some((s: any) => s.endpoint === subscription.endpoint)) {
        pending.push({
          endpoint: subscription.endpoint,
          keys: subscription.toJSON().keys,
          subscribedAt: new Date().toISOString(),
        });
        window.sessionStorage.setItem("campus_care_pending_push", JSON.stringify(pending));
      }
    }
    return;
  }

  const { error } = await supabase.from(PUSH_SUBSCRIPTIONS_TABLE).upsert({
    user_id: user.id,
    endpoint: subscription.endpoint,
    p256dh: subscription.toJSON().keys?.p256dh,
    auth: subscription.toJSON().keys?.auth,
    subscribed_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  if (error) {
    console.error("[push] Failed to save subscription:", error);
  }
}

export async function unsubscribeFromPush(endpoint: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const existing = window.sessionStorage.getItem("campus_care_pending_push");
      if (existing) {
        const pending: any[] = JSON.parse(existing);
        const filtered = pending.filter((s: any) => s.endpoint !== endpoint);
        window.sessionStorage.setItem("campus_care_pending_push", JSON.stringify(filtered));
      }
    }
    return;
  }

  const { error } = await supabase
    .from(PUSH_SUBSCRIPTIONS_TABLE)
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", endpoint);

  if (error) {
    console.error("[push] Failed to remove subscription:", error);
  }
}

export async function getPushSubscriptions(): Promise<any[]> {
  const { data, error } = await supabase
    .from(PUSH_SUBSCRIPTIONS_TABLE)
    .select("*");

  if (error) {
    console.error("[push] Failed to fetch subscriptions:", error);
    return [];
  }

  return data || [];
}
