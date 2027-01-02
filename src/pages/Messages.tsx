import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { MessageBubble } from "@/components/MessageBubble";
import { ConversationList } from "@/components/ConversationList";
import ChatView from "@/components/ChatView";
import {
  getMessages,
  listConversations,
  markRead,
  sendMessage,
  type ConversationView,
} from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import {
  markMessageRead,
  subscribeToRealtimeConversations,
} from "@/lib/supabaseApi";
import { useRealtimeConversation } from "@/hooks/useRealtimeConversation";
import { formatISTDateTime } from "@/lib/time";
import type { MessageItem } from "@/data/sampleData";
import { toast } from "sonner";

export default function Messages() {
  const user = getCurrentUser();
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [msgList, setMsgList] = useState<MessageItem[]>([]);
  const [allMessages, setAllMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const markedReadIdsRef = useRef<Set<string>>(new Set());
  const [searchParams] = useSearchParams();

  const loadConversations = useCallback(async () => {
    if (!user.id) return;
    try {
      const list = await listConversations(user.id);
      setConversations(list);
      setActiveConvId((current) => {
        if (current && list.some((c) => c.id === current)) return current;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  const loadAllMessages = useCallback(async () => {
    if (!user.id || conversations.length === 0) return;
    try {
      const results = await Promise.all(
        conversations.map((c) => getMessages(user.id, c.id))
      );
      setAllMessages(results.flat());
    } catch {
      // Best effort — last message preview may be incomplete
    }
  }, [user.id, conversations]);

  const loadMessages = useCallback(async () => {
    if (!user.id || !activeConvId) {
      setMsgList([]);
      return;
    }
    try {
      const msgs = await getMessages(user.id, activeConvId);
      setMsgList(msgs);
      await markRead(user.id, activeConvId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load messages");
    }
  }, [user.id, activeConvId]);

  useEffect(() => {
    loadConversations();
    const unsubStore = subscribeToStore((cols) => {
      if (
        cols.includes("conversations") ||
        cols.includes("messages") ||
        cols.includes("bookings")
      ) {
        loadConversations();
      }
    });
    const unsubRealtime = subscribeToRealtimeConversations(() => {
      void loadConversations();
    });
    return () => {
      unsubStore();
      unsubRealtime();
    };
  }, [loadConversations]);

  // Pre-select a conversation from the ?conversationId= query param
  useEffect(() => {
    const convId = searchParams.get("conversationId");
    if (convId && conversations.some((c) => c.id === convId)) {
      setActiveConvId(convId);
    }
  }, [conversations, searchParams, setActiveConvId]);

  useEffect(() => {
    loadAllMessages();
  }, [conversations, loadAllMessages]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const { broadcastMessage, broadcastRead } = useRealtimeConversation({
    conversationId: activeConvId ?? "",
    userId: user.id,
    userName: user.name,
    onNewMessage: (incoming) => {
      setMsgList((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      setAllMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      if (incoming.senderId !== user.id) {
        markedReadIdsRef.current.add(incoming.id);
        if (activeConvId) {
          void markRead(user.id, activeConvId);
        }
        void broadcastRead(incoming.id);
      }
    },
  });

  // Broadcast read receipts for unread messages from the partner when conversation opens
  useEffect(() => {
    if (!activeConvId || !user.id || msgList.length === 0) return;

    const conv = conversations.find((c) => c.id === activeConvId);
    const participant = conv?.participants.find((p) => p.userId === user.id);
    const lastReadMs = participant?.lastReadAt
      ? new Date(participant.lastReadAt).getTime()
      : 0;

    const unreadFromPartner = msgList.filter(
      (m) =>
        m.senderId !== user.id &&
        new Date(m.sentAt).getTime() > lastReadMs &&
        !markedReadIdsRef.current.has(m.id)
    );

    if (unreadFromPartner.length > 0) {
      for (const msg of unreadFromPartner) {
        markedReadIdsRef.current.add(msg.id);
      }
      const markAndBroadcast = async () => {
        for (const msg of unreadFromPartner) {
          await markMessageRead(msg.id, user.id).catch(() => {});
          void broadcastRead(msg.id);
        }
      };
      void markAndBroadcast();
    }
  }, [activeConvId, conversations, user.id, msgList, broadcastRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList]);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const partnerName = activeConv
    ? user.role === "student"
      ? activeConv.counselorName
      : activeConv.studentName
    : "";

  const handleInputChange = useCallback((value: string) => {
    setInput(value);
  }, []);

  const handleSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim() || !activeConv || !user.id || !activeConv.canSend) return;

      const text = input.trim();
      setInput("");
      setSending(true);
      try {
        const newMsg = await sendMessage(user.id, activeConv.id, text);
        setMsgList((prev) =>
          prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
        );
        setAllMessages((prev) =>
          prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
        );
        void broadcastMessage(newMsg);
      } catch (err) {
        void toast.error(err instanceof Error ? err.message : "Failed to send message");
        setInput(text);
      } finally {
        setSending(false);
      }
    },
    [input, activeConv, user.id, sendMessage, setMsgList, setAllMessages, broadcastMessage, toast]
  );

  // Mobile fullscreen chat overlay component
  const MobileChat = () => {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-white">
        <ChatView
          activeConv={activeConv}
          user={user}
          messages={msgList}
          onSend={handleSend}
          input={input}
          onInputChange={handleInputChange}
          sending={sending}
          onBack={() => setMobileShowChat(false)}
        />
      </div>
    );
  };

  // Mobile conversation list component
  const MobileList = () => {
    return (
      <ConversationList
        conversations={conversations}
        messages={allMessages}
        user={user}
        onSelect={(convId) => {
          setActiveConvId(convId);
          setMobileShowChat(true);
        }}
        activeConvId={activeConvId}
      />
    );
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Messaging
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Direct communication for approved and completed appointments.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading conversations...</p>
      ) : conversations.length === 0 ? (
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
          <div className="p-10">
            <EmptyState
              title="No active conversations"
              description="Conversations are created automatically once a counseling slot is approved."
            />
          </div>
        </Card>
      ) : (
        <div>
          {/* Mobile and desktop layout */}
          <div className="lg:hidden">
                      {mobileShowChat ? (
                        <MobileChat />
                      ) : (
                        <MobileList />
                      )}
                    </div>

          {/* Desktop: split view */}
          <div className="hidden lg:flex gap-4 h-[600px]">
            <div className="w-[380px] flex-shrink-0">
              <ConversationList
                conversations={conversations}
                messages={allMessages}
                user={user}
                onSelect={setActiveConvId}
                activeConvId={activeConvId}
              />
            </div>
            <div className="flex-1 flex flex-col">
              {activeConv ? (
                <ChatView
                  activeConv={activeConv}
                  user={user}
                  messages={msgList}
                  onSend={handleSend}
                  input={input}
                  onInputChange={handleInputChange}
                  sending={sending}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                  <EmptyState
                    title="Select a conversation"
                    description="Tap a conversation on the left to start chatting."
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}