import { useEffect, useState } from "react";
import { WifiOff, Wifi, AlertCircle } from "lucide-react";
import { usePWA } from "@/hooks/usePWA";
import { toast } from "sonner";

interface OfflineIndicatorProps {
  className?: string;
}

export function OfflineIndicator({ className }: OfflineIndicatorProps = {}) {
  const { isOnline } = usePWA();
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setShowToast(true);
      toast.warning("You are offline. Some features may be limited.", {
        description: "Cached pages remain accessible.",
        action: {
          label: "Dismiss",
          onClick: () => setShowToast(false),
        },
      });
    }
  }, [isOnline]);

  if (!isOnline) {
    return (
      <div
        className={`fixed top-0 left-0 right-0 bg-rose-600 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2 z-50 ${className || ""}`}
      >
        <WifiOff className="w-4 h-4" />
        <span>You are offline — cached content is still available</span>
      </div>
    );
  }

  return null;
}
