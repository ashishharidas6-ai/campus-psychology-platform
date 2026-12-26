import { useEffect, useState, useCallback } from "react";
import { Bell, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { listNotifications, markNotificationRead } from "@/lib/api";
import { subscribeToRealtimeNotifications } from "@/lib/supabaseApi";
import { getSession } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import type { NotificationItem } from "@/data/sampleData";
import { formatISTDateTime } from "@/lib/time";

export function NotificationBell() {
  const user = getSession();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      const items = await listNotifications(user.id);
      setNotifications(items);
    } catch {
      // Ignore if unauthenticated
    }
  }, [user?.id]);

  useEffect(() => {
    load();
    const unsubStore = subscribeToStore((cols) => {
      if (cols.includes("notifications")) load();
    });
    const unsubRealtime = user?.id
      ? subscribeToRealtimeNotifications(user.id, () => {
          load();
        })
      : undefined;
    return () => {
      unsubStore();
      unsubRealtime?.();
    };
  }, [load, user?.id]);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const handleMarkRead = async (id: string) => {
    if (!user?.id) return;
    await markNotificationRead(user.id, id);
    await load();
  };

  if (!user) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-xl text-[#1B2F3A] hover:bg-[#EEF5F4]"
          aria-label={`Notifications (${unreadCount} unread)`}
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 rounded-2xl border-[#D4E4E1] shadow-lg">
        <div className="px-4 py-3 border-b border-[#D4E4E1] flex items-center justify-between bg-[#EEF5F4]/60 rounded-t-2xl">
          <span className="font-heading font-semibold text-sm text-[#1B2F3A]">Notifications</span>
          <span className="text-xs text-slate-600">{unreadCount} unread</span>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-[#D4E4E1]">
          {notifications.length === 0 ? (
            <p className="p-4 text-xs text-slate-500 text-center">No notifications yet.</p>
          ) : (
            notifications.slice(0, 15).map((n) => (
              <div
                key={n.id}
                className={`p-3.5 text-xs space-y-1.5 ${
                  n.readAt ? "bg-white text-slate-600" : "bg-teal-50/50 text-[#1B2F3A]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="leading-relaxed font-medium">{n.message}</p>
                  {!n.readAt && (
                    <button
                      onClick={() => handleMarkRead(n.id)}
                      className="shrink-0 p-1 rounded-lg hover:bg-teal-100 text-teal-700"
                      title="Mark as read"
                      aria-label="Mark notification as read"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">{formatISTDateTime(n.createdAt)}</p>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
