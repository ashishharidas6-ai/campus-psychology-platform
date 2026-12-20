import { Info } from "lucide-react";

export function DemoBanner() {
  return (
    <div
      role="status"
      className="w-full bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2 text-center"
    >
      <Info className="w-3.5 h-3.5 shrink-0 text-amber-700" />
      <span>
        <strong>Demo Mode (Single Browser)</strong> — Use sample data only. Do not enter real student names, IDs, or clinical notes.
      </span>
    </div>
  );
}
