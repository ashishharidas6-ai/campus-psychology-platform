import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  text: string;
  senderName: string;
  timestamp: string;
  read: boolean;
  isSender: boolean;
}

export function MessageBubble({
  text,
  senderName,
  timestamp,
  read,
  isSender,
}: MessageBubbleProps) {
  const time = new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={cn(
        "flex flex-col mb-4",
        isSender ? "items-end" : "items-start"
      )}
    >
      {!isSender && (
        <span className="text-xs text-slate-500 mb-1">{senderName}</span>
      )}
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2 text-sm break-words shadow-sm",
          isSender
            ? "bg-teal-600 text-white rounded-tr-none"
            : "bg-slate-100 text-slate-900 rounded-tl-none"
        )}
      >
        {text}
      </div>
      <div className={cn("flex items-center gap-1 mt-0.5", isSender ? "ml-auto" : "")}>
        <span className="text-[10px] text-slate-400">{time}</span>
        {!isSender && !read && (
          <span className="w-1.5 h-1.5 rounded-full bg-teal-600" aria-label="unread" />
        )}
      </div>
    </div>
  );
}