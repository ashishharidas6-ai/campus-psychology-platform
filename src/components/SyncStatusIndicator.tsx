import { useEffect, useRef, useState } from "react";
import { AlertCircle, Cloud, RefreshCw, WifiOff } from "lucide-react";
import { toast } from "sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getSyncState,
  pullFromServer,
  subscribeToSyncState,
  type SyncState,
} from "@/lib/dbSync";
import { cn } from "@/lib/utils";

function formatRelativeTime(timestamp: number | null, now: number): string {
  if (!timestamp) return "Not synced yet";
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 5) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

export function SyncStatusIndicator({ className }: { className?: string }) {
  const [state, setState] = useState<SyncState>(() => getSyncState());
  const [now, setNow] = useState(() => Date.now());
  const wasOfflineRef = useRef(state.status === "offline");

  useEffect(() => {
    setState(getSyncState());
    return subscribeToSyncState(setState);
  }, []);

  useEffect(() => {
    if (state.status === "offline") {
      wasOfflineRef.current = true;
    } else if (state.status === "synced" && wasOfflineRef.current) {
      wasOfflineRef.current = false;
      toast.success("Back online — database synced", {
        description: "Your view is up to date with the latest records.",
      });
    }
  }, [state.status]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const handleManualSync = () => {
    if (state.status !== "syncing") {
      void pullFromServer();
    }
  };

  const relativeTime = formatRelativeTime(state.lastSyncedAt, now);

  const config = {
    idle: {
      label: "Connecting",
      badgeClass:
        "bg-muted text-muted-foreground border-border hover:bg-muted/80",
      tooltipTitle: "Connecting to live database",
      tooltipDetail: "Waiting for initial sync...",
    },
    syncing: {
      label: "Syncing",
      badgeClass:
        "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-800",
      tooltipTitle: "Syncing with database",
      tooltipDetail: state.lastSyncedAt
        ? `Last synced ${relativeTime}`
        : "Fetching latest records...",
    },
    synced: {
      label: "Live",
      badgeClass:
        "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/80 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800",
      tooltipTitle: "Live sync active",
      tooltipDetail: `Last synced ${relativeTime} • Click to refresh`,
    },
    offline: {
      label: "Offline",
      badgeClass:
        "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100/80 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800",
      tooltipTitle: "You are offline",
      tooltipDetail: "Will resume syncing when back online",
    },
    error: {
      label: "Sync error",
      badgeClass:
        "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100/80 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800",
      tooltipTitle: "Database sync error",
      tooltipDetail: `${state.error || "Unable to reach server"} • Click to retry`,
    },
  }[state.status];

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleManualSync}
            role="status"
            aria-live="polite"
            aria-label={`${config.tooltipTitle}. ${config.tooltipDetail}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
              config.badgeClass,
              className
            )}
          >
            {state.status === "syncing" && (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            )}
            {state.status === "synced" && (
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            )}
            {state.status === "offline" && (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            )}
            {state.status === "error" && (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            {state.status === "idle" && (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline whitespace-nowrap">
              {config.label}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end" className="text-xs">
          <p className="font-semibold">{config.tooltipTitle}</p>
          <p className="text-muted-foreground mt-0.5">{config.tooltipDetail}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
