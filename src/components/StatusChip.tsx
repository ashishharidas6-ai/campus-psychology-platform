import { cn } from "@/lib/utils";

interface StatusChipProps {
  status: "requested" | "approved" | "declined" | "completed" | "cancelled" | "available" | "unavailable" | "pending" | "reviewed" | "rejected";
  className?: string;
}

const statusStyles: Record<string, string> = {
  requested: "bg-teal-50 text-teal-700 border border-teal-200",
  approved: "bg-green-50 text-green-700 border border-green-200",
  declined: "bg-red-50 text-red-700 border border-red-200",
  completed: "bg-blue-50 text-blue-700 border border-blue-200",
  cancelled: "bg-gray-50 text-gray-700 border border-gray-200",
  available: "bg-teal-50 text-teal-700 border border-teal-200",
  unavailable: "bg-red-50 text-red-700 border border-red-200",
  pending: "bg-amber-50 text-amber-700 border border-amber-200",
  reviewed: "bg-green-50 text-green-700 border border-green-200",
  rejected: "bg-red-50 text-red-700 border border-red-200",
};

export function StatusChip({ status, className }: StatusChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        statusStyles[status] || statusStyles.requested,
        className
      )}
    >
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}