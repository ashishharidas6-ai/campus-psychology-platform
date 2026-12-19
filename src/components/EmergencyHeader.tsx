import { Phone, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function EmergencyHeader({ className }: { className?: string }) {
  return (
    <Link
      to="/emergency"
      className={cn(
        "flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-full text-sm font-medium hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2",
        className
      )}
      aria-label="Emergency help"
    >
      <AlertCircle className="w-4 h-4" />
      <span>Emergency Help</span>
    </Link>
  );
}