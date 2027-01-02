import { Info } from "lucide-react";
import { isServerSyncEnabled } from "@/lib/dbSync";

export function DemoBanner() {
  const liveSync = isServerSyncEnabled();
  return (
    <div
      role="status"
      className="w-full bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2 text-center"
    >
      <Info className="w-3.5 h-3.5 shrink-0 text-amber-700" />
      <span>
        {liveSync ? (
          <>
            <strong>Live sync active</strong> — Data is saved to the campus server and stays in sync across your devices.
          </>
        ) : (
          <>
            <strong>Offline mode</strong> — Changes stay on this browser only until a server connection is available.
          </>
        )}
      </span>
    </div>
  );
}
