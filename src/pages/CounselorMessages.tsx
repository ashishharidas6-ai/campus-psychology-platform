import { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, User, Clock, CheckCircle2, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PresenceIndicator } from "@/components/PresenceIndicator";
import { EmptyState } from "@/components/EmptyState";
import { listConversations, type ConversationView } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import { subscribeToRealtimeConversations } from "@/lib/supabaseApi";
import { formatISTDateTime } from "@/lib/time";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CounselorMessages() {
  const user = getCurrentUser();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<{
    search: string;
    unreadOnly: boolean;
    onlineOnly: boolean;
  }>({ search: "", unreadOnly: false, onlineOnly: false });

  const [partnerPresence, setPartnerPresence] = useState<Record<string, string>>({});

  const loadConversations = useCallback(async () => {
    if (!user.id) return;
    try {
      const list = await listConversations(user.id);
      setConversations(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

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

  const filteredConversations = useMemo(() => {
    return conversations.filter((conv) => {
      const name = conv.studentName.toLowerCase();
      const matchesSearch = name.includes(filter.search.toLowerCase());
      const matchesUnread = !filter.unreadOnly || conv.unreadCount > 0;
      // For online filter, we'd need presence data; skip for now
      return matchesSearch && matchesUnread;
    });
  }, [conversations, filter]);

  const unreadTotal = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const onlineCount = Object.values(partnerPresence).filter((s) => s === "online").length;

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-heading font-bold text-foreground">Counselor Message Dashboard</h1>
          <Button variant="outline" size="sm" disabled onClick={loadConversations}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-muted-foreground text-sm mt-1">Manage all your student conversations.</p>
        <div className="h-64 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Clock className="w-6 h-6 animate-spin" />
            <span>Loading conversations…</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Counselor Message Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Overview of all your student conversations. Click any conversation to open it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={unreadTotal > 0 ? "destructive" : "default"}
            className="px-3 py-1.5 text-sm"
          >
            {unreadTotal} unread
          </Badge>
          <Button variant="outline" size="sm" onClick={loadConversations}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="rounded-2xl border-border shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-100/30 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total Conversations</p>
                <p className="text-xl font-bold text-foreground">{conversations.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100/30 flex items-center justify-center text-rose-700 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Unread Messages</p>
                <p className="text-xl font-bold text-foreground">{unreadTotal}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Online Students</p>
                <p className="text-xl font-bold text-foreground">{onlineCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardContent className="p-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search students by name…"
                value={filter.search}
                onChange={(e) => setFilter({ ...filter, search: e.target.value })}
                className="flex-1"
              />
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilter({ ...filter, unreadOnly: !filter.unreadOnly })}
                className={cn(
                  "text-xs px-3 py-1.5",
                  filter.unreadOnly ? "bg-teal-100/30 text-teal-700 dark:text-teal-400 border-teal-200" : ""
                )}
              >
                <CheckCircle2 className="w-3 h-3 mr-1.5" />
                Unread only
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilter({ ...filter, onlineOnly: !filter.onlineOnly })}
                className={cn(
                  "text-xs px-3 py-1.5",
                  filter.onlineOnly ? "bg-emerald-100/30 text-emerald-700 dark:text-emerald-400 border-emerald-200" : ""
                )}
              >
                <PresenceIndicator status="online" showLabel={false} className="mr-1.5" />
                Online only
              </Button>
              <span className="text-xs text-muted-foreground ml-auto">
                {filteredConversations.length} of {conversations.length}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Conversation List */}
      <Card className="rounded-2xl border-border shadow-sm overflow-hidden">
        <CardHeader className="py-3.5 px-4 border-b border-border bg-muted/40">
          <CardTitle className="text-sm font-heading text-foreground">
            Conversations
          </CardTitle>
        </CardHeader>
        <div className="divide-y divide-border">
          {filteredConversations.length === 0 ? (
            <CardContent className="py-10">
              <EmptyState
                title={filter.search || filter.unreadOnly || filter.onlineOnly ? "No matching conversations" : "No conversations yet"}
                description={
                  filter.search || filter.unreadOnly || filter.onlineOnly
                    ? "Try adjusting your search or filter criteria."
                    : "Conversations are created automatically when a booking is approved."
                }
              />
            </CardContent>
          ) : (
            filteredConversations.map((conv) => {
              const isUnread = conv.unreadCount > 0;
              const status = partnerPresence[conv.studentId];
              return (
                <button
                  key={conv.id}
                  onClick={() => navigate(`/counselor/messages?conversation=${conv.id}`)}
                  className={cn(
                    "w-full text-left px-4 py-4 flex items-center justify-between gap-3 transition-colors hover:bg-muted/30",
                    isUnread ? "bg-teal-50/30 border-l-2 border-l-teal-700 dark:bg-teal-900/20" : ""
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-background border border-border flex items-center justify-center text-primary shadow-sm">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {conv.studentName}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <PresenceIndicator
                          status={(status as any) || "offline"}
                          showLabel={false}
                        />
                        <span className="text-[11px] text-muted-foreground">
                          {conv.canSend ? "Active thread" : "Messaging disabled"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                      <p className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                        Last message
                      </p>
                      <p className="text-xs font-medium text-foreground">
                        {formatISTDateTime(conv.updatedAt)}
                      </p>
                    </div>
                    {isUnread && (
                      <span className="px-2.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                        {conv.unreadCount}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      →
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}

// Badge component (simple inline version)
function Badge({ variant = "default", className, children }: { variant?: "default" | "destructive"; className?: string; children: React.ReactNode }) {
  const base = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold";
  const variants = {
    default: "bg-muted text-muted-foreground border-border",
    destructive: "bg-destructive text-destructive-foreground border-border",
  };
  return (
    <span className={cn(base, variants[variant], className)}>
      {children}
    </span>
  );
}
