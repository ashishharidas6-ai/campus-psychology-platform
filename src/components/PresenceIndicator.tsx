import { cn } from "@/lib/utils";

interface PresenceIndicatorProps {
  status: "online" | "offline" | "away";
  showLabel?: boolean;
  className?: string;
}

export function PresenceIndicator({
  status,
  showLabel = false,
  className,
}: PresenceIndicatorProps) {
  const config = {
    online: { dot: "bg-emerald-500", label: "text-emerald-700", text: "Online" },
    away: { dot: "bg-amber-500", label: "text-amber-700", text: "Away" },
    offline: { dot: "bg-slate-400", label: "text-slate-500", text: "Offline" },
  }[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-medium",
        className
      )}
    >
      <span
        className={cn(
          "w-2 h-2 rounded-full animate-pulse",
          config.dot
        )}
      />
      {showLabel && <span className={config.label}>{config.text}</span>}
    </span>
  );
}