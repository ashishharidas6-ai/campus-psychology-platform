import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Send, User, AlertTriangle, Users, CalendarPlus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MessageBubble } from "@/components/MessageBubble";
import { EmptyState } from "@/components/EmptyState";
import { PresenceIndicator } from "@/components/PresenceIndicator";
import { ReadReceipts } from "@/components/ReadReceipts";
import { OfflineSyncBanner } from "@/components/OfflineSyncBanner";
import { ConversationSearch } from "@/components/ConversationSearch";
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
  broadcastRealtimeMessage,
  broadcastTypingStatus,
  subscribeToRealtimeMessagesExtended,
  subscribeToRealtimeConversations,
  type RealtimeConnectionStatus,
  type TypingPayload,
  markMessageRead,
  getUnreadMessageCount,
  broadcastReadReceipt,
  broadcastPresence,
  type MessageRead,
} from "@/lib/supabaseApi";
import { initOfflineSync, subscribeToSyncState, getOfflineSyncState } from "@/lib/offlineSync";
import { formatISTDateTime } from "@/lib/time";
import type { MessageItem, RosterEntry, Slot } from "@/data/sampleData";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MESSAGE_PAGE_SIZE = 50;

export default function Messages() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const isCounselor = user.role === "counselor";

  // Read conversation id from URL query param (?conversation=<id>)
  const urlConversationId = new URLSearchParams(location.search).get("conversation") || undefined;

  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [msgList, setMsgList] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>("connecting");
  const [partnerTypingName, setPartnerTypingName] = useState<string | null>(null);
  const [messageReads, setMessageReads] = useState<Record<string, string[]>>({}); // messageId -> userIds who read
  const [partnerPresence, setPartnerPresence] = useState<{ userId: string; status: string } | null>(null);
  const [offset, setOffset] = useState(0); // pagination offset for loading more history

  // Available counselors & open slots for students
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [openSlots, setOpenSlots] = useState<Slot[]>([]);
  const [requestingSlotId, setRequestingSlotId] = useState<string | null>(null);

  // Offline sync state
  const [syncState, setSyncState] = useState(getOfflineSyncState());

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const partnerTypingTimeoutRef = useRef<number | null>(null);
  const lastTypingSentAtRef = useRef<number>(0);
  const stopTypingTimeoutRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const unsubscribePresenceRef = useRef<(() => void) | null>(null);

  // Initialize offline sync
  useEffect(() => {
    const unsub = initOfflineSync();
    const syncUnsub = subscribeToSyncState(setSyncState);
    return () => {
      unsub();
      syncUnsub();
    };
  }, []);

  const loadConversations = useCallback(async () => {
    if (!user.id) return;
    try {
      const list = await listConversations(user.id);
      setConversations(list);
      setActiveConvId((prev) => {
        // Prefer the conversation from the URL query param
        if (urlConversationId && list.some((c) => c.id === urlConversationId)) {
          return urlConversationId;
        }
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
  }, [user.id, user.role, urlConversationId]);

  const loadMessages = useCallback(async (loadMore = false) => {
    if (!user.id || !activeConvId) {
      setMsgList([]);
      return;
    }
    try {
      const msgs = await getMessages(user.id, activeConvId);
      // Apply pagination: load more prepends older messages
      if (loadMore) {
        setMsgList((prev) => [...msgs.slice(0, offset), ...prev]);
      } else {
        setMsgList(msgs.slice(0, MESSAGE_PAGE_SIZE));
        setOffset(MESSAGE_PAGE_SIZE);
      }
      await markRead(user.id, activeConvId);
      // Refresh unread counts locally
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConvId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load messages");
    }
  }, [user.id, activeConvId, offset]);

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

  // Subscribe to realtime messages for active conversation
  useEffect(() => {
    if (!activeConvId || !user.id) return;
    setPartnerTypingName(null);
    setPartnerPresence(null);

    const unsub = subscribeToRealtimeMessagesExtended(
      activeConvId,
      (incoming) => {
        setMsgList((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        if (incoming.senderId !== user.id) {
          setPartnerTypingName(null);
          void markRead(user.id, activeConvId!);
          // Mark this specific message as read
          void markMessageRead(incoming.id, user.id);
          setMessageReads((prev) => ({
            ...prev,
            [incoming.id]: [...(prev[incoming.id] ?? []), user.id],
          }));
        }
      },
      (receipt) => {
        // Handle read receipt broadcast
        setMessageReads((prev) => {
          const existing = prev[receipt.messageId] ?? [];
          if (!existing.includes(receipt.userId)) {
            return { ...prev, [receipt.messageId]: [...existing, receipt.userId] };
          }
          return prev;
        });
      },
      (presence) => {
        // Handle presence broadcast
        if (presence.userId !== user.id) {
          setPartnerPresence({ userId: presence.userId, status: presence.status });
        }
      },
      (typing) => {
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
      setRealtimeStatus
    );

    // Broadcast our presence when entering conversation
    void broadcastPresence(activeConvId, user.id, user.name, "online").catch(() => {});

    return () => {
      if (partnerTypingTimeoutRef.current) {
        window.clearTimeout(partnerTypingTimeoutRef.current);
      }
      // Broadcast away/offline when leaving
      void broadcastPresence(activeConvId, user.id, user.name, "away").catch(() => {});
      unsub();
    };
  }, [activeConvId, user.id]);

  // Mark messages as read when conversation becomes active
  useEffect(() => {
    if (!activeConvId || !user.id) return;
    const markAllRead = async () => {
      await markRead(user.id, activeConvId);
      // Mark all unread messages from partner as read
      const unread = msgList.filter((m) => m.senderId !== user.id);
      for (const m of unread) {
        await markMessageRead(m.id, user.id);
        setMessageReads((prev) => ({
          ...prev,
          [m.id]: [...(prev[m.id] ?? []), user.id],
        }));
      }
    };
    markAllRead();
  }, [activeConvId, user.id, msgList]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList]);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const partnerName = activeConv
    ? user.role === "student"
      ? activeConv.counselorName
      : activeConv.studentName
    : "";

  // Determine partner's userId for presence
  const partnerUserId = activeConv
    ? user.role === "student"
      ? activeConv.counselorId
      : activeConv.studentId
    : "";

  // Check if a message is read by the partner
  const isMessageRead = (message: MessageItem): boolean => {
    if (message.senderId === user.id) {
      const readers = messageReads[message.id] ?? [];
      return readers.length > 0;
    }
    return true; // Received messages are considered "read" by the receiver
  };

  const handleInputChange = (value: string) => {
    setInput(value);
    if (!activeConvId || !user.id || !activeConv?.canSend) return;

    const now = Date.now();
    if (value.trim().length > 0) {
      if (now - lastTypingSentAtRef.current > 1500) {
        lastTypingSentAtRef.current = now;
        void broadcastTypingStatus(activeConvId, user.id, user.name, true).catch(() => {});
      }
      if (stopTypingTimeoutRef.current) {
        window.clearTimeout(stopTypingTimeoutRef.current);
      }
      stopTypingTimeoutRef.current = window.setTimeout(() => {
        void broadcastTypingStatus(activeConvId, user.id, user.name, false).catch(() => {});
      }, 2000);
    } else {
      if (stopTypingTimeoutRef.current) {
        window.clearTimeout(stopTypingTimeoutRef.current);
      }
      void broadcastTypingStatus(activeConvId, user.id, user.name, false).catch(() => {});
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
    void broadcastTypingStatus(activeConv.id, user.id, user.name, false).catch(() => {});

    try {
      const newMsg = await sendMessage(user.id, activeConv.id, text);
      setMsgList((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
      void broadcastRealtimeMessage(activeConv.id, newMsg).catch(() => {});
      // Mark our own message as read by us
      await markMessageRead(newMsg.id, user.id);
      setMessageReads((prev) => ({
        ...prev,
        [newMsg.id]: [user.id],
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message");
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const handleLoadMore = async () => {
    if (!activeConvId || !user.id) return;
    setOffset((prev) => prev + MESSAGE_PAGE_SIZE);
    await loadMessages(true);
  };

  const hasMoreHistory = msgList.length > 0 && offset < msgList.length + MESSAGE_PAGE_SIZE;

  // Filter conversations for search
  const [searchFilter, setSearchFilter] = useState<{
    search: string;
    unreadOnly: boolean;
    onlineOnly: boolean;
  }>({ search: "", unreadOnly: false, onlineOnly: false });

  const filteredConversations = useMemo(() => {
    return conversations.filter((conv) => {
      const name = (user.role === "student" ? conv.counselorName : conv.studentName || "").toLowerCase();
      const matchesSearch = name.includes(searchFilter.search.toLowerCase());
      const matchesUnread = !searchFilter.unreadOnly || conv.unreadCount > 0;
      // For counselors, we'd need presence data; for now skip online filter
      return matchesSearch && matchesUnread;
    });
  }, [conversations, searchFilter, user.role]);

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-foreground">
          Messaging
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Direct communication for approved and completed appointments.
        </p>
      </div>

      {/* Offline Sync Banner */}
      <OfflineSyncBanner />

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
        <p className="text-sm text-muted-foreground">Loading conversations...</p>
      ) : conversations.length === 0 ? (
        <Card className="rounded-2xl border-border shadow-sm">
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
            <CardHeader className="py-3.5 px-4 border-b border-border bg-muted/40">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-heading text-foreground">
                  Conversations ({conversations.length})
                </CardTitle>
                {isCounselor && (
                  <Button variant="outline" size="sm" onClick={() => setSearchFilter({ search: "", unreadOnly: false, onlineOnly: false })}>
                    <RefreshCw className="w-3 h-3" />
                  </Button>
                )}
              </div>
            </CardHeader>
            {isCounselor ? (
              <ConversationSearch
                conversations={conversations.map((c) => ({
                  id: c.id,
                  studentName: c.studentName,
                  counselorName: c.counselorName,
                  unreadCount: c.unreadCount,
                }))}
                onFilterChange={(filtered) => {
                  setConversations(filtered as ConversationView[]);
                }}
              />
            ) : null}
            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {filteredConversations.map((conv) => {
                const name = user.role === "student" ? conv.counselorName : conv.studentName;
                const isSelected = conv.id === activeConvId;
                const partnerId = user.role === "student" ? conv.counselorId : conv.studentId;
                const isPartnerOnline = partnerPresence?.userId === partnerId && partnerPresence.status === "online";
                return (
                  <button
                    key={conv.id}
                    onClick={() => setActiveConvId(conv.id)}
                    className={cn(
                      "w-full text-left px-4 py-3.5 flex items-center justify-between gap-2 transition-colors",
                      isSelected ? "bg-primary/10 border-l-4 border-l-primary" : "hover:bg-muted/30"
                    )}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-background border border-border flex items-center justify-center text-primary shadow-sm flex-shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground truncate">{name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <PresenceIndicator
                            status={isPartnerOnline ? "online" : "offline"}
                            showLabel={false}
                          />
                          <span className="text-[10px] text-muted-foreground">
                            {conv.canSend ? "Active" : "Disabled"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {conv.unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              {filteredConversations.length === 0 && conversations.length > 0 && (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-muted-foreground">No conversations match your filter.</p>
                </div>
              )}
            </div>
          </Card>

          {/* Active Chat */}
          <Card className="rounded-2xl border-border shadow-sm md:col-span-2 flex flex-col overflow-hidden">
            {activeConv ? (
              <>
                <CardHeader className="border-b border-border py-3.5 bg-muted/40">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-background border border-border flex items-center justify-center text-primary shadow-sm">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <CardTitle className="text-base font-heading text-foreground">
                          {partnerName}
                        </CardTitle>
                        <div className="flex items-center gap-1.5">
                          <PresenceIndicator
                            status={partnerPresence?.status === "online" ? "online" : partnerPresence?.status === "away" ? "away" : "offline"}
                            showLabel
                          />
                          <span className="text-xs text-muted-foreground">
                            {activeConv.canSend ? "Consultation thread" : activeConv.blockReason}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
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
                        {realtimeStatus === "connected" ? "Live" : "Connecting"}
                      </span>
                      {!syncState.isOnline && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold border border-rose-200">
                          Offline
                        </span>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <div className="flex-1 relative overflow-hidden">
                  <div
                    ref={messagesContainerRef}
                    className="overflow-y-auto p-4 md:p-6 space-y-3 h-full"
                    onScroll={(e) => {
                      // Load more when scrolled to top
                      const target = e.target as HTMLElement;
                      if (target.scrollTop === 0 && hasMoreHistory) {
                        void handleLoadMore();
                      }
                    }}
                  >
                    {msgList.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        No messages yet. Start the conversation below.
                      </p>
                    ) : (
                      msgList.map((msg) => (
                        <MessageBubble
                          key={msg.id}
                          text={msg.body}
                          timestamp={formatISTDateTime(msg.sentAt)}
                          isSender={msg.senderId === user.id}
                          senderName={msg.senderId !== user.id ? msg.senderName : undefined}
                          read={isMessageRead(msg)}
                          status={msg.senderId === user.id && !isMessageRead(msg) ? "sent" : "read"}
                        />
                      ))
                    )}
                    <div ref={messagesEndRef} />
                    {hasMoreHistory && (
                      <div className="text-center py-2">
                        <Button variant="outline" size="sm" onClick={handleLoadMore} disabled={sending}>
                          Load more messages
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {partnerTypingName && (
                  <div className="px-4 py-1.5 bg-muted/60 border-t border-border/70 flex items-center gap-2 text-xs text-primary">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce" />
                    </span>
                    <span className="font-medium">{partnerTypingName} is typing...</span>
                  </div>
                )}

                <div className="p-4 border-t border-border bg-background">
                  {!activeConv.canSend ? (
                    <p className="text-xs text-rose-700 text-center py-2 font-medium">
                      {activeConv.blockReason}
                    </p>
                  ) : (
                    <form onSubmit={handleSend} className="flex gap-2">
                      <Input
                        value={input}
                        onChange={(e) => handleInputChange(e.target.value)}
                        placeholder="Type your message…"
                        className="bg-muted/50 border-border rounded-xl flex-1"
                        disabled={!syncState.isOnline}
                      />
                      <Button
                        type="submit"
                        disabled={sending || !input.trim() || !activeConv.canSend}
                        className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl px-5"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </form>
                  )}
                  {!syncState.isOnline && (
                    <p className="text-xs text-rose-600 text-center mt-1">
                      You are offline. Message will be sent when you reconnect.
                    </p>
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