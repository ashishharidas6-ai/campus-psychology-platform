import { Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function EmergencyHeader({ className }: { className?: string }) {
  return (
    <Link to="/emergency" className={className}>
      <Button
        variant="outline"
        size="sm"
        className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 rounded-xl gap-2 font-medium"
      >
        <Phone className="w-4 h-4 text-rose-600 animate-pulse" />
        <span>Emergency Help</span>
      </Button>
    </Link>
  );
}
