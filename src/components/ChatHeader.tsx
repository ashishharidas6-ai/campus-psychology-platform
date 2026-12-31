import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatHeaderProps {
  partnerName: string;
  onBack?: () => void;
}

export function ChatHeader({ partnerName, onBack }: ChatHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[var(--bger)] bg-[var(--bg)]/40",
        "dark:border-gray-700 dark:bg-gray-900/40"
      )}
    >
      {onBack && (
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-teal-700 hover:text-teal-800 lg:hidden"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="text-sm font-medium">Back</span>
        </button>
      )}
      <h2 className="text-base font-semibold text-[var(--partner-color)]">{partnerName}</h2>
      <div className="flex-1" />
    </div>
  );
}