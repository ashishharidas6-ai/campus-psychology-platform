import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getSession } from "@/lib/auth";
import { checkUpcomingSessionReminders } from "@/lib/api";
import { subscribeToStore } from "@/lib/store";
import { subscribeToRealtimeNotifications } from "@/lib/supabaseApi";
import { toast } from "sonner";
import type { NotificationItem } from "@/data/sampleData";

export function RealtimeNotificationToast() {
  const user = getSession();
  const navigate = useNavigate();
  const shownIdsRef = useRef<Set<string>>(new Set());

  const showNotificationToast = useCallback(
    (notification: NotificationItem) => {
      if (shownIdsRef.current.has(notification.id)) return;
      shownIdsRef.current.add(notification.id);

      const targetRoute = notification.message.startsWith("New message")
        ? user?.role === "counselor"
          ? "/counselor/messages"
          : "/student/messages"
        : user?.role === "counselor"
        ? "/counselor/dashboard"
        : user?.role === "admin"
        ? "/admin"
        : "/student/dashboard";

      const icon =
        notification.type === "session_reminder"
          ? "⏰"
          : notification.type === "booking_cancelled"
          ? "⚠️"
          : "🔔";

      toast(notification.message, {
        description: notification.createdAt
          ? new Date(notification.createdAt).toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : undefined,
        icon,
        action: {
          label: "View",
          onClick: () => {
            navigate(targetRoute);
          },
        },
      });
    },
    [navigate, user?.role]
  );

  useEffect(() => {
    if (!user?.id) return;

    const unsubRealtime = subscribeToRealtimeNotifications(
      user.id,
      showNotificationToast
    );

    const runReminderCheck = async () => {
      if (user.role !== "student") return;
      try {
        const reminders = await checkUpcomingSessionReminders(user.id);
        for (const reminder of reminders) {
          showNotificationToast(reminder);
        }
      } catch {
        // Ignore transient reminder check errors
      }
    };

    void runReminderCheck();
    const intervalId = window.setInterval(() => {
      void runReminderCheck();
    }, 30_000);

    const unsubStore = subscribeToStore((cols) => {
      if (cols.includes("bookings")) {
        void runReminderCheck();
      }
    });

    return () => {
      unsubRealtime();
      unsubStore();
      window.clearInterval(intervalId);
    };
  }, [user?.id, user?.role, showNotificationToast]);

  return null;
}
