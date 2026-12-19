import { Phone, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function EmergencyFAB({ className }: { className?: string }) {
  return (
    <Link
      to="/emergency"
      className={cn(
        "fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 bg-teal-600 text-white rounded-full shadow-lg hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2",
        className
      )}
      aria-label="Emergency help"
    >
      <AlertCircle className="w-6 h-6" />
      <span className="sr-only">Emergency help</span>
    </Link>
  );
}