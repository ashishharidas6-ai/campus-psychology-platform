import { cn } from "@/lib/utils";
import { Check, CheckCheck } from "lucide-react";

interface MessageBubbleProps {
  text: string;
  timestamp: string;
  isSender: boolean;
  senderName?: string;
  read?: boolean;
}

export function MessageBubble({
  text,
  timestamp,
  isSender,
  senderName,
  read = true,
}: MessageBubbleProps) {
  return (
    <div
      className={cn(
        "flex flex-col mb-3 max-w-[80%] sm:max-w-[70%]",
        isSender ? "ml-auto items-end" : "mr-auto items-start"
      )}
    >
      {senderName && !isSender && (
        <span className="text-xs font-medium text-slate-500 mb-1 ml-1">
          {senderName}
        </span>
      )}
      <div
        className={cn(
          "rounded-2xl px-4 py-3 text-sm shadow-sm",
          isSender
            ? "bg-teal-700 text-white rounded-br-none"
            : "bg-[#EEF5F4] text-[#1B2F3A] border border-[#D4E4E1] rounded-bl-none"
        )}
      >
        <p className="leading-relaxed whitespace-pre-wrap">{text}</p>
      </div>
      <div
        className={cn(
          "flex items-center gap-1 mt-1 text-[11px] text-slate-400 px-1",
          isSender ? "justify-end" : "justify-start"
        )}
      >
        <span>{timestamp}</span>
        {isSender && (
          <span className={cn(read ? "text-teal-600" : "text-slate-400")}>
            {read ? <CheckCheck className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          </span>
        )}
      </div>
    </div>
  );
}
