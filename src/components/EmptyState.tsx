import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-2xl border border-dashed border-[#D4E4E1] bg-[#EEF5F4]/30">
      <div className="w-12 h-12 rounded-2xl bg-white border border-[#D4E4E1] flex items-center justify-center text-teal-700 mb-4 shadow-sm">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-heading font-semibold text-base text-[#1B2F3A] mb-1">
        {title}
      </h3>
      <p className="text-sm text-slate-600 max-w-sm mb-4">{description}</p>
      {actionLabel && onAction && (
        <Button
          onClick={onAction}
          className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-sm"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
