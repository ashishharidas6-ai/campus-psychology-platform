import { useEffect, useState } from "react";
import { Download, X, Share2, Smartphone, CheckCircle2, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePWA } from "@/hooks/usePWA";
import { toast } from "sonner";

interface PWAInstallPromptProps {
  className?: string;
}

export function PWAInstallPrompt({ className }: PWAInstallPromptProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, installPWA, platform } = usePWA();
  const [dismissed, setDismissed] = useState(false);

  // Don't show if already installed or dismissed
  if (isInstalled || dismissed) {
    return null;
  }

  // Only show on mobile
  if (!isIOS && !isAndroid) {
    return null;
  }

  // For Android, only show when installable (beforeinstallprompt received)
  // For iOS, always show since there's no beforeinstallprompt event
  if (!isInstallable && !isIOS) {
    return null;
  }

  const isMobile = isIOS || isAndroid;

  return (
    <div
      className={`
        fixed bottom-4 left-4 right-4 sm:bottom-4 sm:left-auto sm:right-4 sm:w-80
        bg-white border border-[#D4E4E1] rounded-2xl shadow-xl p-4 flex items-center gap-3 z-50
        animate-in slide-in-from-bottom-2 duration-300
        ${className || ""}
      `}
    >
      <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
        {platform === "ios" ? (
          <Share2 className="w-5 h-5" />
        ) : (
          <Download className="w-5 h-5" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-heading font-semibold text-[#1B2F3A] text-sm leading-tight">
          Install Campus Care App
        </h3>
        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
          {platform === "ios"
            ? "Use Safari → Share → Add to Home Screen for offline access."
            : "Add our app to your home screen for fast, offline access."}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          onClick={() => {
            installPWA();
            setDismissed(true);
          }}
          className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold px-3 py-2"
        >
          {platform === "ios" ? "Add to Home Screen" : "Install"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDismissed(true)}
          className="text-xs border-[#D4E4E1] px-3 py-2"
        >
          Maybe later
        </Button>
      </div>
    </div>
  );
}
