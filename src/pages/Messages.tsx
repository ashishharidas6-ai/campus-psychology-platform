import { useState, useEffect, useRef } from "react";
import { Send, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MessageBubble } from "@/components/MessageBubble";
import { messages as sampleMessages, type MessageItem } from "@/data/sampleData";
import { getMessages, sendMessage } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { toast } from "sonner";

export default function Messages() {
  const user = getCurrentUser();
  const [msgList, setMsgList] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getMessages().then((data) => {
      setMsgList(data);
    });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const text = input.trim();
    setInput("");
    setSending(true);

    try {
      const newMsg = await sendMessage({
        senderId: user.id,
        senderName: user.name,
        recipientId: "user-2",
        text,
      });
      setMsgList((prev) => [...prev, newMsg]);
    } catch {
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto h-[calc(100vh-10rem)] flex flex-col">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Secure Counselor Messaging
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Direct, encrypted communication with your assigned campus counselor.
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm flex-1 flex flex-col overflow-hidden">
        <CardHeader className="border-b border-[#D4E4E1] py-4 bg-[#EEF5F4]/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white border border-[#D4E4E1] flex items-center justify-center text-teal-700 shadow-sm">
              <User className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-heading text-[#1B2F3A]">
                Dr. Sarah Johnson
              </CardTitle>
              <p className="text-xs text-slate-600">Lead Clinical Psychologist • Online</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
          {msgList.map((msg) => (
            <MessageBubble
              key={msg.id}
              text={msg.text}
              timestamp={msg.timestamp}
              isSender={msg.senderId === user.id}
              senderName={msg.senderName}
              read={msg.read}
            />
          ))}
          <div ref={messagesEndRef} />
        </CardContent>

        <div className="p-4 border-t border-[#D4E4E1] bg-white">
          <form onSubmit={handleSend} className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your confidential message..."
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
        </div>
      </Card>
    </div>
  );
}
