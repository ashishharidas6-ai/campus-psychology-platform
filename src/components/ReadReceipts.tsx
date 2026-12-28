import { Check, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReadReceiptsProps {
  read: boolean;
  className?: string;
}

export function ReadReceipts({ read = true, className }: ReadReceiptsProps) {
  return (
    <span
      className={cn(
        "flex items-center gap-1 text-[11px]",
        read ? "text-emerald-600" : "text-slate-400",
        className
      )}
    >
      {read ? (
        <CheckCheck className="w-3.5 h-3.5" />
      ) : (
        <Check className="w-3.5 h-3.5" />
      )}
    </span>
  );
}