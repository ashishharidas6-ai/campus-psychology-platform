import { cn } from "@/lib/utils";

type StatusType =
  | "requested"
  | "approved"
  | "declined"
  | "completed"
  | "cancelled"
  | "uploaded"
  | "verified"
  | "rejected"
  | "open"
  | "booked"
  | "closed"
  | "pending"
  | "reviewed"
  | "available"
  | "unavailable";

interface StatusChipProps {
  status: StatusType;
  className?: string;
}

const statusConfig: Record<StatusType, { label: string; className: string }> = {
  requested: {
    label: "Requested",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  approved: {
    label: "Approved",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  declined: {
    label: "Declined",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
  completed: {
    label: "Completed",
    className: "bg-blue-50 text-blue-800 border-blue-200",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  uploaded: {
    label: "Pending Review",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  verified: {
    label: "Verified",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  pending: {
    label: "Pending Review",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  reviewed: {
    label: "Verified",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  rejected: {
    label: "Rejected",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
  open: {
    label: "Open",
    className: "bg-teal-50 text-teal-800 border-teal-200",
  },
  booked: {
    label: "Booked",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  closed: {
    label: "Closed",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
  available: {
    label: "Available",
    className: "bg-teal-50 text-teal-800 border-teal-200",
  },
  unavailable: {
    label: "Unavailable",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export function StatusChip({ status, className }: StatusChipProps) {
  const config = statusConfig[status] || {
    label: status,
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
        config.className,
        className
      )}
    >
      {config.label}
    </span>
  );
}
