import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { User, MessageCircle, Phone, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import {
  createConversation,
  listConversations,
  listOpenSlots,
} from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { readCollection, subscribeToStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { PublicUser, RosterEntry } from "@/data/sampleData";
import { toast } from "sonner";

export default function CounselorDirectory() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [counselors, setCounselors] = useState<PublicUser[]>([]);
  const [rosterMap, setRosterMap] = useState<Map<string, RosterEntry>>(new Map());
  const [openSlotCounts, setOpenSlotCounts] = useState<Map<string, number>>(new Map());
  const [conversations, setConversations] = useState<
    { id: string; counselorId: string; counselorName: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user.id) return;
    try {
      setLoading(true);
      const [usersData, rosterData, convData, slotData] = await Promise.all([
        readCollection("users"),
        readCollection("roster"),
        listConversations(user.id),
        listOpenSlots(0),
      ]);

      const counselorUsers = usersData.filter((u) => u.role === "counselor");
      setCounselors(counselorUsers);

      const rosterById = new Map<string, RosterEntry>();
      for (const r of rosterData) {
        rosterById.set(r.counselorId, r);
      }
      setRosterMap(rosterById);

      // Map counselorId -> conversation info for quick lookup
      const convByCounselor = new Map<
        string,
        { id: string; counselorId: string; counselorName: string }
      >();
      for (const c of convData) {
        convByCounselor.set(c.counselorId, {
          id: c.id,
          counselorId: c.counselorId,
          counselorName: c.counselorName,
        });
      }
      setConversations(Array.from(convByCounselor.values()));

      // Count open slots per counselor for today
      const slotCounts = new Map<string, number>();
      for (const s of slotData) {
        const count = slotCounts.get(s.counselorId) ?? 0;
        slotCounts.set(s.counselorId, count + 1);
      }
      setOpenSlotCounts(slotCounts);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load counselors");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore((cols) => {
      if (
        cols.includes("users") ||
        cols.includes("roster") ||
        cols.includes("conversations") ||
        cols.includes("slots") ||
        cols.includes("bookings")
      ) {
        loadData();
      }
    });
  }, [loadData]);

  const handleChat = async (counselor: PublicUser) => {
    if (!user.id) return;

    // Check if a conversation already exists
    const existing = conversations.find((c) => c.counselorId === counselor.id);
    if (existing) {
      navigate(`/student/messages?conversationId=${existing.id}`);
      return;
    }

    // Create a new conversation
    setCreating(counselor.id);
    try {
      const conv = await createConversation(
        user.id,
        counselor.id,
        user.name,
        counselor.name
      );
      navigate(`/student/messages?conversationId=${conv.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start conversation");
    } finally {
      setCreating(null);
    }
  };

  const openCount = (counselorId: string) => openSlotCounts.get(counselorId) ?? 0;
  const rosterEntry = (counselorId: string) => rosterMap.get(counselorId);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4">
        <div className="text-sm text-slate-500 text-center">Loading counselors...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Counselor Directory
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Browse available campus counselors and start a conversation. Times shown in IST.
        </p>
      </div>

      {counselors.length === 0 ? (
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
          <CardContent className="p-10">
            <EmptyState
              icon={User}
              title="No counselors available"
              description={
                "No counselors have been added to the directory yet. Please check back later or contact administration."
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {counselors.map((counselor) => {
            const entry = rosterEntry(counselor.id);
            const slots = openCount(counselor.id);
            const onDuty = entry?.onDuty ?? false;
            const hasConversation = conversations.some((c) => c.counselorId === counselor.id);
            const isCreating = creating === counselor.id;

            return (
              <Card
                key={counselor.id}
                className={cn(
                  "rounded-2xl border-[#D4E4E1] shadow-sm flex flex-col transition-all hover:shadow-md",
                  onDuty ? "border-teal-200 bg-teal-50/40" : "border-[#D4E4E1] bg-white"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#EEF5F4] flex items-center justify-center text-teal-700 shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <CardTitle className="text-base font-heading text-[#1B2F3A] leading-tight">
                          {counselor.name}
                        </CardTitle>
                        <Badge
                          variant={onDuty ? "default" : "outline"}
                          className={cn(
                            "text-[10px] px-2 py-0.5",
                            onDuty
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          )}
                        >
                          {onDuty ? "On Duty" : "Off Duty"}
                        </Badge>
                      </div>
                      {slots > 0 && (
                        <div className="flex items-center gap-1 text-xs text-teal-700 font-medium mb-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{slots} open slot{slots > 1 ? "s" : ""} today</span>
                        </div>
                      )}
                      {entry?.phone && (
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{entry.phone}</span>
                        </p>
                      )}
                      {entry?.email && !entry?.phone && (
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <span className="text-slate-400 shrink-0">@</span>
                          <span>{entry.email}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Campus Counselor
                    </span>
                    <Button
                      onClick={() => handleChat(counselor)}
                      disabled={isCreating}
                      size="sm"
                      className="w-fit bg-teal-700 hover:bg-teal-800 text-white rounded-lg px-3 py-1.5 gap-1.5"
                    >
                      {isCreating ? (
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-3 h-3 animate-spin" />
                          Starting…
                        </span>
                      ) : hasConversation ? (
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-3 h-3" />
                          Open Chat
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-3 h-3" />
                          Message
                        </span>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
