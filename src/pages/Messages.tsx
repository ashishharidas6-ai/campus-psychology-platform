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
      toast