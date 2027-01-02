"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Users, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  listSessions,
  registerSession,
  subscribeToSessions,
  getCurrentTabId,
  type UserSession,
} from "@/lib/session";
import { getCurrentUser } from "@/lib/auth";

export function ActiveSessionsIndicator() {
  const user = getCurrentUser();
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshSessions = async () => {
    if (!user.id) return;
    setLoading(true);
    try {
      const list = await listSessions(user.id);
      setSessions(list);
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user.id) return;

    void registerSession(user.id).then(() => {
      void refreshSessions();
    });

    const unsub = subscribeToSessions((event) => {
      if (event.userId === user.id) {
        if (event.type === "session:kicked") {
          void refreshSessions();
          return;
        }
        if (
          event.type === "session:registered" ||
          event.type === "session:heartbeat" ||
          event.type === "session:ended"
        ) {
          void refreshSessions();
          return;
        }
        if (event.type === "session:conflict" && event.sessions) {
          setSessions(event.sessions);
        }
      }
    });

    return () => {
      unsub();
    };
  }, [user.id]);

  const activeSessions = sessions.filter((s) => s.status === "active");
  const otherSessions = activeSessions.filter((s) => s.tabId !== getCurrentTabId());
  const isMultiSession = otherSessions.length > 0;

  if (!user.id) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          onClick={refreshSessions}
          className={cn(
            "flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors hover:bg-muted",
            isMultiSession
              ? "bg-teal-700/10 text-teal-700 border border-teal-700/30"
              : "text-muted-foreground"
          )}
          aria-label={`Active sessions: ${activeSessions.length}`}
          title={`${activeSessions.length} active session${activeSessions.length === 1 ? "" : "s"}`}
        >
          <Users className="w-3 h-3" />
          {isMultiSession && (
            <Badge variant="destructive" className="h-5 w-5 min-w-[18px] px-1 text-[10px]">
              {otherSessions.length}
            </Badge>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-1">
              <Users className="w-3 h-3" /> Active Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Loading…
              </div>
            ) : activeSessions.length === 0 ? (
              <div className="py-4 text-sm text-muted-foreground text-center">
                No active sessions
              </div>
            ) : (
              <div className="divide-y divide-border">
                {activeSessions.map((session) => {
                  const isCurrent = session.tabId === getCurrentTabId();
                  const lastHeartbeat = new Date(session.lastHeartbeat).toLocaleTimeString(
                    [],
                    { hour: "2-digit", minute: "2-digit" }
                  );
                  return (
                    <div
                      key={session.id}
                      className={cn(
                        "flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors",
                        isCurrent ? "bg-teal-700/10" : ""
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground">
                            {isCurrent ? "This tab" : `Tab ${session.tabId.slice(-8)}`}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {lastHeartbeat} • {session.status}
                            {session.userAgent ? ` • ${session.userAgent.slice(0, 30)}…` : ""}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="text-xs font-medium text-teal-700">
                            Active
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </PopoverContent>
    </Popover>
  );
}
