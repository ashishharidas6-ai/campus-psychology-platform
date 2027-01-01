import { cn } from "@/lib/utils";
import { memo, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { MessageBubble } from "@/components/MessageBubble";
import { ChatHeader } from "@/components/ChatHeader";
import { formatISTDateTime } from "@/lib/time";
import type { ConversationView } from "@/lib/api";
import type { MessageItem } from "@/data/sampleData";

interface ChatViewProps {
  activeConv: ConversationView | null;
  user: { id: string; name: string; role: string };
  messages: MessageItem[];
  onSend: (e: React.FormEvent) => void;
  input: string;
  onInputChange: (value: string) => void;
  sending: boolean;
  onBack?: () => void;
  fullscreen?: boolean;
}

function ChatView({
  activeConv,
  user,
  messages,
  onSend,
  input,
  onInputChange,
  sending,
  onBack,
  fullscreen = false,
}: ChatViewProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Restore focus to the input after re-renders to prevent mobile keyboard dismissal
  useEffect(() => {
    inputRef.current?.focus();
  }, [input]);

  const partnerName = activeConv
    ? user.role === "student"
      ? activeConv.counselorName
      : activeConv.studentName
    : "";

  return (
    <div
      className={cn(
        "flex flex-col h-full",
        fullscreen ? "bg-white dark:bg-black" : "bg-white dark:bg-gray-900 border-l border-[var(--bger)]"
      )}
    >
      <ChatHeader partnerName={partnerName} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <EmptyState
              title="No messages yet"
              description="Start the conversation below."
            />
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                text={msg.body}
                timestamp={formatISTDateTime(msg.sentAt)}
                isSender={msg.senderId === user.id}
                senderName={msg.senderId !== user.id ? msg.senderName : undefined}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <div className="p-4 border-t dark:border-gray-700 bg-white dark:bg-gray-900">
        {!activeConv?.canSend ? (
          <p className="text-xs text-rose-700 text-center py-2 font-medium">
            {activeConv.blockReason ?? "Messaging is disabled."}
          </p>
        ) : (
          <form onSubmit={onSend} className="flex gap-2">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="Type a message..."
              className="bg-[var(--input-bg)] rounded-xl flex-1 placeholder-white/40 focus-outline"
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
    </div>
  );
}

export default memo(ChatView);