import { cn } from "@/lib/utils";
import { MessageCircle } from "lucide-react";
import type { ConversationView } from "@/lib/api";
import type { MessageItem } from "@/data/sampleData";
import { formatISTTime } from "@/lib/time";

interface ConversationListProps {
  conversations: ConversationView[];
  messages: MessageItem[];
  user: { id: string; name: string; role: string };
  onSelect: (convId: string) => void;
  activeConvId: string | null;
}

interface ConversationListItem {
  conv: ConversationView;
  lastMsg: MessageItem | undefined;
  lastMsgTime: string;
  unreadCount: number;
}

export function ConversationList({
  conversations,
  messages,
  user,
  onSelect,
  activeConvId,
}: ConversationListProps) {
  // Compute last message per conversation from the messages array
  const lastMsgByConv = new Map<string, MessageItem>();
  for (const msg of messages) {
    const existing = lastMsgByConv.get(msg.conversationId);
    if (!existing || new Date(msg.sentAt).getTime() > new Date(existing.sentAt).getTime()) {
      lastMsgByConv.set(msg.conversationId, msg);
    }
  }

  // Compute unread count per conversation: messages from the other participant
  const conversationItems: ConversationListItem[] = conversations.map((conv) => {
    const name =
      user.role === "student" ? conv.counselorName : conv.studentName;
    const lastMsg = lastMsgByConv.get(conv.id);
    const lastMsgTime = lastMsg
      ? formatISTTime(lastMsg.sentAt)
      : formatISTTime(conv.updatedAt);

    // Count messages from the other participant (not sent by current user)
    const unreadCount = messages.filter(
      (msg) => msg.conversationId === conv.id && msg.senderId !== user.id
    ).length;

    return {
      conv,
      lastMsg,
      lastMsgTime,
      unreadCount,
    };
  });

  const handleSelect = (conv: ConversationView) => {
    onSelect(conv.id);
  };

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <MessageCircle className="w-10 h-10 text-slate-300 mb-3" />
        <p className="text-sm text-slate-500">No conversations yet</p>
      </div>
    );
  }

  // Helper to determine button classes based on theme
  const getButtonClasses = (isSelected: boolean, canSend: boolean) => {
    const base = "w-full text-left px-4 py-4 flex items-center gap-3 transition-colors";
    const selected = isSelected
      ? "bg-teal-50 border-l-4 border-l-teal-700"
      : "hover:bg-slate-50";
    const disabled = !canSend ? "opacity-70 grayscale" : "";
    return cn(base, selected, disabled);
  };

  // Helper to determine avatar classes based on theme
  const getAvatarClasses = () => {
    return "w-10 h-10 rounded-full bg-white border border-[var(--border)] shadow-sm";
  };

  // Helper to determine text classes based on theme
  const getNameClasses = () => "text-sm font-medium";
  const getTimeClasses = () => "text-[11px]";

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <MessageCircle className="w-10 h-10 text-slate-300 mb-3" />
        <p className="text-sm text-slate-500">No conversations yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full border-r border-[#D4E4E1] bg-[#EEF5F4]/30 dark:bg-gray-900/30">
      <div className="border-b border-[#D4E4E1] bg-white px-4 py-3 dark:bg-gray-800 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-[#1B2F3A] dark:text-gray-100">Conversations</h2>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-[#D4E4E1] dark:divide-gray-700">
        {conversationItems.map((item) => {
          const isSelected = item.conv.id === activeConvId;
          const name = user.role === "student" ? item.conv.counselorName : item.conv.studentName;

          return (
            <button
              key={item.conv.id}
              onClick={() => handleSelect(item.conv)}
              className={getButtonClasses(isSelected, item.conv.canSend)}
            >
              <div
                className="w-10 h-10 rounded-full bg-white border border-[var(--border)] flex items-center justify-center text-teal-700 shadow-sm"
              >
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#1B2F3A] truncate">
                  {name}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {item.lastMsg ? item.lastMsg.body : "No messages yet"}
                </p>
              </div>
              <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                {item.lastMsgTime}
              </span>
              {/* Unread message badge */}
              {item.unreadCount > 0 && (
                <span
                  className="absolute right-3 top-3 rounded-2xl bg-teal-700 text-white text-xs px-2 py-1 shadow-sm"
                >
                  {item.unreadCount > 99 ? "99+" : item.unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}