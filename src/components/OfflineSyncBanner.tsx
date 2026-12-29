import { useEffect, useState, useCallback } from "react";
import { WifiOff, Wifi, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import {
  subscribeToSyncState,
  getOfflineSyncState,
  type OfflineSyncState,
} from "@/lib/offlineSync";
import { cn } from "@/lib/utils";

export function OfflineSyncBanner() {
  const [state, setState] = useState<OfflineSyncState>(getOfflineSyncState());

  const handleStateChange = useCallback((next: OfflineSyncState) => {
    setState(next);
  }, []);

  useEffect(() => {
    const unsub = subscribeToSyncState(handleStateChange);
    return unsub;
  }, [handleStateChange]);

  if (state.isOnline && state.syncStatus === "synced" && state.pendingCount === 0) {
    return null;
  }

  if (!state.isOnline) {
    return (
      <div className="fixed top-0 left-0 right-0 bg-rose-600 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2 z-50 shadow-sm">
        <WifiOff className="w-4 h-4" />
        <span>You are offline — messages will be queued and sent when you reconnect</span>
      </div>
    );
  }

  if (state.syncStatus === "syncing") {
    return (
      <div className="fixed top-0 left-0 right-0 bg-amber-500 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2 z-50 shadow-sm animate-pulse">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Syncing {state.pendingCount} message{state.pendingCount !== 1 ? "s" : ""}…</span>
      </div>
    );
  }

  if (state.pendingCount > 0) {
    return (
      <div className="fixed top-0 left-0 right-0 bg-amber-100 text-amber-900 text-xs font-medium px-4 py-2 flex items-center justify-between gap-2 z-50 shadow-sm border border-amber-200">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{state.pendingCount} pending message{state.pendingCount !== 1 ? "s" : ""}</span>
        </div>
        <button
          onClick={() => {
            // Trigger sync via state change - the sync interval will pick it up
          }}
          className="text-amber-700 underline hover:text-amber-900 text-[11px] font-medium"
        >
          Sync now
        </button>
      </div>
    );
  }

  return null;
}