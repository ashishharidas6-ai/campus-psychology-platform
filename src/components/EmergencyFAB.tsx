import { Phone, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function EmergencyFAB({ className }: { className?: string }) {
  return (
    <div className={`fixed bottom-20 right-4 z-50 md:hidden ${className || ""}`}>
      <Link to="/emergency">
        <Button
          size="lg"
          className="bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow-lg px-4 py-3 h-auto flex items-center gap-2 animate-pulse"
        >
          <Phone className="w-5 h-5" />
          <span className="font-heading font-semibold text-sm">Emergency Help</span>
        </Button>
      </Link>
    </div>
  );
}
