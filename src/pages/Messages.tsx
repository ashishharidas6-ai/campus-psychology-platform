import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Send, User, AlertTriangle, Users, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MessageBubble, type MessageStatus } from "@/components/MessageBubble";
import { EmptyState } from "@/components/EmptyState";
import {
  getMessages,
  listConversations,
  markRead,
  sendMessage,
  listRoster,
  listOpenSlots,
  requestBooking,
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
import type { MessageItem, RosterEntry, Slot } from "@/data/sampleData";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function Messages() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [msgList, setMsgList] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [partnerTypingName, setPartnerTypingName] = useState<string | null>(null);
  const [readByPartner, setReadByPartner] = useState<Set<string>>(new Set());
  const [deliveryStatus, setDeliveryStatus] = useState<
    Record<string, MessageStatus>
  >({});
  const [partnerPresence, setPartnerPresence] = useState<{
    userId: string;
    userName: string;
    status: string;
  } | null>(null);

  // Available counselors & open slots for students
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [openSlots, setOpenSlots] = useState<Slot[]>([]);
  const [requestingSlotId, setRequestingSlotId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const partnerTypingTimeoutRef = useRef<number | null>(null);
  const lastTypingSentAtRef = useRef<number>(0);
  const stopTypingTimeoutRef = useRef<number | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user.id) return;
    try {
      const list = await listConversations(user.id);
      setConversations(list);
      setActiveConvId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id ?? null;
      });

      if (user.role === "student") {
        const [rosterData, slotsData] = await Promise.all([
          listRoster(),
          listOpenSlots(0),
        ]);
        setRoster(rosterData);
        setOpenSlots(slotsData);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setLoading(false);
    }
  }, [user.id, user.role]);

  const loadMessages = useCallback(async () => {
    if (!user.id || !activeConvId) {
      setMsgList([]);
      return;
    }
    try {
      const msgs = await getMessages(user.id, activeConvId);
      setMsgList(msgs);
      await markRead(user.id, activeConvId);
      // Refresh unread counts locally
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConvId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load messages");
    }
  }, [user.id, activeConvId]);

  useEffect(() => {
    loadConversations();
    const unsubStore = subscribeToStore((cols) => {
      if (cols.includes("conversations") || cols.includes("messages") || cols.includes("bookings")) {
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

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const {
    status: realtimeStatus,
    broadcastMessage,
    broadcastTyping,
    broadcastDelivered,
    broadcastRead,
  } = useRealtimeConversation({
    conversationId: activeConvId ?? "",
    userId: user.id,
    userName: user.name,
    onNewMessage: (incoming) => {
      setMsgList((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      if (incoming.senderId !== user.id) {
        setPartnerTypingName(null);
        void markRead(user.id, activeConvId!);
        // Acknowledge delivery of partner's message to the sender
        void broadcastDelivered(incoming.id);
      }
    },
    onDelivered: (receipt) => {
      if (receipt.userId !== user.id) {
        setDeliveryStatus((prev) => ({
          ...prev,
          [receipt.messageId]: "delivered",
        }));
      }
    },
    onReadReceipt: (receipt) => {
      if (receipt.userId !== user.id) {
        setReadByPartner((prev) => {
          const next = new Set(prev);
          next.add(receipt.messageId);
          return next;
        });
        setDeliveryStatus((prev) => ({
          ...prev,
          [receipt.messageId]: "read",
        }));
      }
    },
    onTyping: (typing) => {
      if (typing.userId === user.id) return;
      if (partnerTypingTimeoutRef.current) {
        window.clearTimeout(partnerTypingTimeoutRef.current);
      }
      if (typing.isTyping) {
        setPartnerTypingName(typing.userName);
        partnerTypingTimeoutRef.current = window.setTimeout(() => {
          setPartnerTypingName(null);
        }, 3000);
      } else {
        setPartnerTypingName(null);
      }
    },
    onPresence: (presence) => {
      if (presence.userId !== user.id) {
        setPartnerPresence(presence);
      }
    },
  });

  // Broadcast read receipts for unread messages from the partner when conversation opens
  useEffect(() => {
    if (!activeConvId || !user.id || msgList.length === 0) return;

    const unreadFromPartner = msgList.filter(
      (m) => m.senderId !== user.id && !readByPartner.has(m.id)
    );

    if (unreadFromPartner.length > 0) {
      const markAndBroadcast = async () => {
        for (const msg of unreadFromPartner) {
          await markMessageRead(msg.id, user.id);
          void broadcastRead(msg.id);
        }
        setReadByPartner((prev) => {
          const next = new Set(prev);
          unreadFromPartner.forEach((m) => next.add(m.id));
          return next;
        });
      };
      void markAndBroadcast();
    }
  }, [activeConvId, user.id, msgList, readByPartner, broadcastRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList]);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const partnerName = activeConv
    ? user.role === "student"
      ? activeConv.counselorName
      : activeConv.studentName
    : "";

  const handleInputChange = (value: string) => {
    setInput(value);
    if (!activeConvId || !user.id || !activeConv?.canSend) return;

    const now = Date.now();
    if (value.trim().length > 0) {
      if (now - lastTypingSentAtRef.current > 1500) {
        lastTypingSentAtRef.current = now;
        void broadcastTyping(true);
      }
      if (stopTypingTimeoutRef.current) {
        window.clearTimeout(stopTypingTimeoutRef.current);
      }
      stopTypingTimeoutRef.current = window.setTimeout(() => {
        void broadcastTyping(false);
      }, 2000);
    } else {
      if (stopTypingTimeoutRef.current) {
        window.clearTimeout(stopTypingTimeoutRef.current);
      }
      void broadcastTyping(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeConv || !user.id || !activeConv.canSend) return;

    const text = input.trim();
    setInput("");
    setSending(true);
    if (stopTypingTimeoutRef.current) {
      window.clearTimeout(stopTypingTimeoutRef.current);
    }
    void broadcastTyping(false);

    const tempId = `sending-${Date.now()}`;
      setDeliveryStatus((prev) => ({ ...prev, [tempId]: "sending" }));
      try {
        const newMsg = await sendMessage(user.id, activeConv.id, text);
        setMsgList((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
        setDeliveryStatus((prev) => {
          const next = { ...prev };
          delete next[tempId];
          next[newMsg.id] = "sent";
          return next;
        });
        void broadcastMessage(newMsg);
      } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message");
      setInput(text);
    } finally {
      setSending(false);
    }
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

      {/* Persistent Emergency Notice */}
      <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>
            <strong>Chat is not for emergencies.</strong> In an emergency, use Emergency Help.
          </span>
        </div>
        <Link
          to="/emergency"
          className="font-semibold text-rose-800 underline hover:text-rose-950"
        >
          Open Emergency Help &rarr;
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading conversations...</p>
      ) : conversations.length === 0 ? (
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
          <CardContent className="py-10">
            <EmptyState
              title="No active conversations"
              description="Conversations are created automatically once a counseling slot is approved."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[calc(100vh-18rem)] min-h-[420px]">
          {/* Participant List */}
          <Card className="rounded-2xl border-[#D4E4E1] shadow-sm overflow-hidden flex flex-col">
            <CardHeader className="py-3.5 px-4 border-b border-[#D4E4E1] bg-[#EEF5F4]/40">
              <CardTitle className="text-sm font-heading text-[#1B2F3A]">
                Conversations ({conversations.length})
              </CardTitle>
            </CardHeader>
            <div className="flex-1 overflow-y-auto divide-y divide-[#D4E4E1]">
              {conversations.map((conv) => {
                const name = user.role === "student" ? conv.counselorName : conv.studentName;
                const isSelected = conv.id === activeConvId;
                return (
                  <button
                    key={conv.id}
                    onClick={() => setActiveConvId(conv.id)}
                    className={cn(
                      "w-full text-left px-4 py-3.5 flex items-center justify-between gap-2 transition-colors",
                      isSelected ? "bg-teal-50 border-l-4 border-l-teal-700" : "hover:bg-slate-50"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1B2F3A] truncate">{name}</p>
                      <p className="text-[11px] text-slate-500">
                        {conv.canSend ? "Active thread" : "Messaging disabled"}
                      </p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-bold">
                        {conv.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Active Chat */}
          <Card className="rounded-2xl border-[#D4E4E1] shadow-sm md:col-span-2 flex flex-col overflow-hidden">
            {activeConv ? (
              <>
                <CardHeader className="border-b border-[#D4E4E1] py-3.5 bg-[#EEF5F4]/40">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-white border border-[#D4E4E1] flex items-center justify-center text-teal-700 shadow-sm">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <CardTitle className="text-base font-heading text-[#1B2F3A]">
                          {partnerName}
                        </CardTitle>
                        <p className="text-xs text-slate-600">
                          {activeConv.canSend ? "Consultation thread" : activeConv.blockReason}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border",
                          partnerPresence?.status === "online"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : partnerPresence?.status === "away"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                        )}
                      >
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full animate-pulse",
                            partnerPresence?.status === "online"
                              ? "bg-emerald-500"
                              : partnerPresence?.status === "away"
                                ? "bg-amber-500"
                                : "bg-slate-400"
                          )}
                        />
                        {partnerPresence
                          ? `${partnerPresence.userName} (${
                              partnerPresence.status === "online"
                                ? "Online"
                                : partnerPresence.status === "away"
                                  ? "Away"
                                  : "Offline"
                            })`
                          : realtimeStatus === "connected"
                            ? "Live"
                            : "Connecting"}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border",
                          realtimeStatus === "connected"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        )}
                      >
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full",
                            realtimeStatus === "connected"
                              ? "bg-emerald-500 animate-pulse"
                              : "bg-slate-400"
                          )}
                        />
                        {realtimeStatus === "connected" ? "Connected" : "Connecting"}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3">
                  {msgList.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-8">
                      No messages yet. Start the conversation below.
                    </p>
                  ) : (
                    msgList.map((msg) => (
                      <MessageBubble
                        key={msg.id}
                        text={msg.body}
                        timestamp={formatISTDateTime(msg.sentAt)}
                        isSender={msg.senderId === user.id}
                        senderName={msg.senderName}
                        status={
                          msg.senderId === user.id
                            ? deliveryStatus[msg.id] ?? "sent"
                            : undefined
                        }
                      />
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </CardContent>

                {partnerTypingName && (
                  <div className="px-4 py-1.5 bg-[#EEF5F4]/60 border-t border-[#D4E4E1]/70 flex items-center gap-2 text-xs text-teal-800">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce" />
                    </span>
                    <span className="font-medium">{partnerTypingName} is typing...</span>
                  </div>
                )}

                <div className="p-4 border-t border-[#D4E4E1] bg-white">
                  {!activeConv.canSend ? (
                    <p className="text-xs text-rose-700 text-center py-2 font-medium">
                      {activeConv.blockReason}
                    </p>
                  ) : (
                    <form onSubmit={handleSend} className="flex gap-2">
                      <Input
                        value={input}
                        onChange={(e) => handleInputChange(e.target.value)}
                        placeholder="Type your message (sample data only)..."
                        className="bg-[#EEF5F4]/50 border-[#D4E4E1] rounded-xl flex-1"
                      />
                      <Button
                        type="submit"
                        disabled={sending || !input.trim()}
                        className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl px-5"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </form>
                  )}
                </div>
              </>
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}
