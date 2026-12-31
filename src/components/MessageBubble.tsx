import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  text: string;
  timestamp: string;
  isSender: boolean;
  senderName?: string;
}

export function MessageBubble({
  text,
  timestamp,
  isSender,
  senderName,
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
            ? "bg-teal-700 text-white rounded-br-none dark:bg-teal-600 dark:text-white"
            : "bg-[#EEF5F4] text-[#1B2F3A] border border-[#D4E4E1] rounded-bl-none dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700"
        )}
      >
        <p className="leading-relaxed whitespace-pre-wrap">{text}</p>
        <span
          className={cn("block mt-1 text-[11px] text-slate-400", isSender
            ? "text-right"
            : "text-left")}
        >
          {timestamp}
        </span>
      </div>
    </div>
  );
}