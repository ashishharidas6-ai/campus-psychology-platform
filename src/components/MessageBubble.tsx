import { cn } from "@/lib/utils";
import { Check, CheckCheck, Clock } from "lucide-react";

interface MessageBubbleProps {
  text: string;
  timestamp: string;
  isSender: boolean;
  senderName?: string;
  read?: boolean;
  status?: "sending" | "sent" | "delivered" | "read";
}

export function MessageBubble({
  text,
  timestamp,
  isSender,
  senderName,
  read = true,
  status = "sent",
}: MessageBubbleProps) {
  const isPending = status === "sending";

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
          <span
            className={cn(
              "flex items-center gap-1",
              isPending ? "animate-pulse" : ""
            )}
          >
            {isPending ? (
              <Clock className="w-3.5 h-3.5 text-amber-500" />
            ) : read ? (
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Check className="w-3.5 h-3.5 text-slate-400" />
            )}
          </span>
        )}
      </div>
    </div>
  );
}
