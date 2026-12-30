import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatHeaderProps {
  partnerName: string;
  onBack?: () => void;
}

export function ChatHeader({ partnerName, onBack }: ChatHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#D4E4E1] bg-[#EEF5F4]/40">
      {onBack && (
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-teal-700 hover:text-teal-800 lg:hidden"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="text-sm font-medium">Back</span>
        </button>
      )}
      <h2 className="text-base font-semibold text-[#1B2F3A]">{partnerName}</h2>
      <div className="flex-1" />
    </div>
  );
}
