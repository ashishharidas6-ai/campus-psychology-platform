import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getSession } from "@/lib/auth";
import { subscribeToRealtimeNotifications } from "@/lib/supabaseApi";
import { toast } from "sonner";
import type { NotificationItem } from "@/data/sampleData";

export function RealtimeNotificationToast() {
  const user = getSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user?.id) return;

    const unsub = subscribeToRealtimeNotifications(
      user.id,
      (notification: NotificationItem) => {
        const targetRoute = notification.message.startsWith("New message")
          ? user.role === "counselor"
            ? "/counselor/messages"
            : "/student/messages"
          : user.role === "counselor"
          ? "/counselor/dashboard"
          : user.role === "admin"
          ? "/admin"
          : "/student/dashboard";

        toast(notification.message, {
          description: notification.createdAt
            ? new Date(notification.createdAt).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : undefined,
          icon: "🔔",
          action: {
            label: "View",
            onClick: () => {
              navigate(targetRoute);
            },
          },
        });
      }
    );

    return () => {
      unsub();
    };
  }, [user?.id, user?.role, navigate]);

  return null;
}
