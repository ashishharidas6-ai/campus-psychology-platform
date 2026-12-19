import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MessageCircle, User, Clock, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MessageBubble } from "@/components/MessageBubble";
import { messages } from "@/data/sampleData";
import { getMessages, sendMessage } from "@/lib/api";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

export default function Messages() {
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(messages.filter((m) => m.conversationId === "conv-1"));
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    getMessages("conv-1").then(setConversation);
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setSending(true);
    try {
      await sendMessage(
        "conv-1",
        inputText,
        "user-1",
        "Arjun Mehta",
        "student"
      );
      setInputText("");
      toast.success("Message sent");
    } catch (error) {
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/student/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Messages
        </h1>
        <div className="w-10" />
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8">
        {/* Notice Banner */}
        <Card className="mb-6 bg-amber-50 border-amber-100">
          <CardContent className="pt-0">
            <div className="flex items-start gap-3 p-4">
              <MessageCircle className="w-5 h-5 text-amber-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-amber-800 text-sm">
                  Non-Emergency Support
                </h3>
                <p className="text-amber-700 text-xs mt-1">
                  This is not a crisis line. For emergencies, contact campus
                  security at +91-98765-43200 (24/7).
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-200px)]">
          {/* Conversation List */}
          <div className="w-full lg:w-80 border-r border-slate-200 flex flex-col">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-slate-900">
                  Conversations
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 p-3">
                <div className="p-1">
                  <div
                    className="flex items-center gap-3 p-3 rounded-lg bg-teal-50 border border-teal-100 cursor-pointer hover:bg-teal-100 transition-colors"
                  >
                    <div className="w-10 h-10 bg-teal-100 rounded-full flex items-center justify-center text-teal-600">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        Dr. Sarah Johnson
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        You have 1 unread message
                      </p>
                    </div>
                    <div className="text-xs text-teal-600 font-medium">2:00 PM</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Conversation View */}
          <div className="flex-1 flex flex-col bg-white rounded-xl border border-slate-200">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-teal-100 rounded-full flex items-center justify-center text-teal-600">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">Dr. Sarah Johnson</h2>
                  <p className="text-xs text-slate-500">Counselor • Online</p>
                </div>
              </div>
            </CardHeader>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {conversation.length > 0 ? (
                conversation.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    text={msg.text}
                    senderName={msg.senderName}
                    timestamp={msg.timestamp}
                    read={msg.read}
                    isSender={msg.senderId === "user-1"}
                  />
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <p className="text-slate-500 text-sm">No messages yet</p>
                  <p className="text-xs text-slate-400 mt-1">Start the conversation</p>
                </div>
              )}
            </div>

            <form onSubmit={handleSend} className="border-t border-slate-100 p-4 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1"
                />
                <Button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  className="bg-teal-600 hover:bg-teal-700 text-white px-4"
                >
                  <MessageCircle className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}