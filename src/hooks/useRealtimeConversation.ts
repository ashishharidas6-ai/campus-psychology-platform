import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  broadcastDeliveredStatus,
  broadcastReadReceipt,
  broadcastRealtimeMessage,
  broadcastTypingStatus,
  type RealtimeConnectionStatus,
  type TypingPayload,
} from "@/lib/supabaseApi";
import type { MessageItem } from "@/data/sampleData";

// Normalize incoming realtime payloads into the app's MessageItem shape.
// postgres_changes rows use snake_case columns, while broadcast payloads are
// already camelCase MessageItem objects.
function mapIncomingMessage(raw: unknown): MessageItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.conversationId === "string" && typeof r.senderId === "string") {
    return raw as MessageItem;
  }
  if (typeof r.conversation_id === "string" && typeof r.sender_id === "string") {
    return {
      id: String(r.id ?? ""),
      conversationId: r.conversation_id,
      senderId: r.sender_id,
      senderName: String(r.sender_name ?? ""),
      body: String(r.body ?? ""),
      sentAt: String(r.sent_at ?? new Date().toISOString()),
    };
  }
  return null;
}

interface UseRealtimeConversationProps {
  conversationId: string;
  userId: string;
  userName: string;
  onNewMessage: (message: MessageItem) => void;
  onDelivered?: (receipt: { messageId: string; userId: string }) => void;
  onReadReceipt?: (receipt: {
    messageId: string;
    userId: string;
    userName: string;
  }) => void;
  onTyping?: (typing: TypingPayload) => void;
  onPresence?: (presence: {
    userId: string;
    userName: string;
    status: string;
  }) => void;
  onStatusChange?: (status: RealtimeConnectionStatus) => void;
}

export function useRealtimeConversation({
  conversationId,
  userId,
  userName,
  onNewMessage,
  onDelivered,
  onReadReceipt,
  onTyping,
  onPresence,
  onStatusChange,
}: UseRealtimeConversationProps) {
  const [status, setStatus] = useState<RealtimeConnectionStatus>("connecting");
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Keep latest callbacks in a ref so the channel effect does not need to
  // depend on them (they are recreated on every render by the caller).
  const callbacksRef = useRef({
    onNewMessage,
    onDelivered,
    onReadReceipt,
    onTyping,
    onPresence,
  });
  callbacksRef.current = { onNewMessage, onDelivered, onReadReceipt, onTyping, onPresence };

  const broadcastMessage = useCallback(
    (message: MessageItem) => {
      if (channelRef.current) {
        void channelRef.current.send({
          type: "broadcast",
          event: "new_message",
          payload: message,
        });
      } else {
        void broadcastRealtimeMessage(conversationId, message);
      }
    },
    [conversationId]
  );

  const broadcastTyping = useCallback(
    (isTyping: boolean) => {
      if (channelRef.current) {
        void channelRef.current.send({
          type: "broadcast",
          event: "typing",
          payload: { userId, userName, isTyping },
        });
      } else {
        void broadcastTypingStatus(conversationId, userId, userName, isTyping);
      }
    },
    [conversationId, userId, userName]
  );

  const broadcastDelivered = useCallback(
    (messageId: string) => {
      if (channelRef.current) {
        void channelRef.current.send({
          type: "broadcast",
          event: "delivered",
          payload: { messageId, userId },
        });
      } else {
        void broadcastDeliveredStatus(conversationId, messageId, userId);
      }
    },
    [conversationId, userId]
  );

  const broadcastRead = useCallback(
    (messageId: string) => {
      if (channelRef.current) {
        void channelRef.current.send({
          type: "broadcast",
          event: "read_receipt",
          payload: { messageId, userId, userName },
        });
      } else {
        void broadcastReadReceipt(conversationId, messageId, userId, userName);
      }
    },
    [conversationId, userId, userName]
  );

  useEffect(() => {
    if (!conversationId || !userId) return;

    setStatus("connecting");

    const channel = supabase.channel(`messages:${conversationId}`);

    channel
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const mapped = mapIncomingMessage(payload.new);
          if (mapped) {
            callbacksRef.current.onNewMessage(mapped);
          }
        }
      )
      .on("broadcast", { event: "new_message" }, ({ payload }) => {
        const mapped = mapIncomingMessage(payload);
        if (mapped) {
          callbacksRef.current.onNewMessage(mapped);
        }
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload && typeof payload === "object" && "userId" in payload) {
          callbacksRef.current.onTyping?.(payload as TypingPayload);
        }
      })
      .on("broadcast", { event: "delivered" }, ({ payload }) => {
        if (payload && typeof payload === "object" && "messageId" in payload) {
          callbacksRef.current.onDelivered?.(payload as {
            messageId: string;
            userId: string;
          });
        }
      })
      .on("broadcast", { event: "read_receipt" }, ({ payload }) => {
        if (payload && typeof payload === "object" && "messageId" in payload) {
          callbacksRef.current.onReadReceipt?.(payload as {
            messageId: string;
            userId: string;
            userName: string;
          });
        }
      })
      .on("broadcast", { event: "presence" }, ({ payload }) => {
        if (payload && typeof payload === "object" && "userId" in payload) {
          callbacksRef.current.onPresence?.(payload as {
            userId: string;
            userName: string;
            status: string;
          });
        }
      })
      .subscribe((statusStr) => {
        if (statusStr === "SUBSCRIBED") {
          setStatus("connected");
          // Announce presence when joining
          void channel.send({
            type: "broadcast",
            event: "presence",
            payload: { userId, userName, status: "online" },
          });
        } else if (
          statusStr === "CLOSED" ||
          statusStr === "CHANNEL_ERROR" ||
          statusStr === "TIMED_OUT"
        ) {
          setStatus("disconnected");
        }
      });

    channelRef.current = channel;

    return () => {
      // Announce offline presence when leaving
      void channel.send({
        type: "broadcast",
        event: "presence",
        payload: { userId, userName, status: "offline" },
      });
      void supabase.removeChannel(channel);
      channelRef.current = null;
      setStatus("disconnected");
    };
  }, [conversationId, userId, userName]);

  return {
    status,
    broadcastMessage,
    broadcastTyping,
    broadcastDelivered,
    broadcastRead,
  };
}
