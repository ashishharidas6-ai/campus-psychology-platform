import { cn } from "@/lib/utils";
import { Clock, Check, CheckCheck } from "lucide-react";

export type MessageStatus = "sending" | "sent" | "delivered" | "read";

interface MessageBubbleProps {
  text: string;
  timestamp: string;
  isSender: boolean;
  senderName?: string;
  status?: MessageStatus;
}

function statusIcon(status: MessageStatus | undefined) {
  switch (status) {
    case "sending":
      return <Clock className="w-3.5 h-3.5 animate-spin" />;
    case "sent":
      return <Check className="w-3.5 h-3.5" />;
    case "delivered":
      return <CheckCheck className="w-3.5 h-3.5" />;
    case "read":
      return <CheckCheck className="w-3.5 h-3.5 fill-current" />;
    default:
      return <Check className="w-3.5 h-3.5" />;
  }
}

export function MessageBubble({
  text,
  timestamp,
  isSender,
  senderName,
  status = "sent",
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
          <span
            className={cn(
              status === "sending"
                ? "text-slate-400 animate-pulse"
                : status === "read"
                  ? "text-teal-600"
                  : "text-slate-400"
            )}
          >
            {statusIcon(status)}
          </span>
        )}
      </div>
    </div>
  );
}
