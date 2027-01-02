import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { subscribeToPush, unsubscribeFromPush } from "@/lib/push";
import { toast } from "sonner";

export type PlatformType = "ios" | "android" | "desktop" | null;

export interface PWAState {
  isOnline: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  platform: PlatformType;
  deferredPrompt: any | null;
  pushSubscription: PushSubscription | null;
  pushPermission: NotificationPermission;
  installPWA: () => Promise<void>;
  enablePushNotifications: () => Promise<void>;
  disablePushNotifications: () => Promise<void>;
}

const isIOS = () => {
  return (
    /iPad|iPhone|iPod/.test(navigator.platform) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
    (typeof window !== "undefined" &&
      /iPad|iPhone|iPod/.test(navigator.userAgent))
  );
};

const isAndroid = () => {
  return (
    /Android/.test(navigator.platform) || /Android/.test(navigator.userAgent)
  );
};

const isStandalone = () => {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true
  );
};

export function registerPWA() {
  if (typeof window !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        console.log("[PWA] Service Worker registered:", registration.scope);
      })
      .catch((error) => {
        console.error("[PWA] Service Worker registration failed:", error);
      });
  }
}

export function usePWA(): PWAState {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isInstallable, setIsInstallable] = useState<boolean>(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(isStandalone());
  const [deferredPrompt, setDeferredPrompt] = useState<any | null>(null);
  const [pushSubscription, setPushSubscription] = useState<PushSubscription | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>("default");

  const platform: PlatformType = useCallback(() => {
    if (isIOS()) return "ios";
    if (isAndroid()) return "android";
    return "desktop";
  }, [])();

  // Check if app is already installed (running as standalone PWA)
  useEffect(() => {
    setIsInstalled(isStandalone());
  }, []);

  // Listen for beforeinstallprompt event (Android Chrome/Edge)
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as any);
      setIsInstallable(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, []);

  // Online/offline detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Check push notification permission and subscription on mount
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushPermission(Notification.permission);
    }

    if (typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window) {
      navigator.serviceWorker.ready
        .then((registration) => registration.pushManager.getSubscription())
        .then((subscription) => {
          setPushSubscription(subscription);
        })
        .catch(() => {
          // Push not supported or error
        });
    }
  }, []);

  // Install the PWA - handles both Android (beforeinstallprompt) and iOS (manual instructions)
  const installPWA = useCallback(async () => {
    if (deferredPrompt) {
      // Android: use the beforeinstallprompt event
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstallable(false);
        setDeferredPrompt(null);
        setIsInstalled(true);
        toast.success("App installed successfully!");
      } else {
        toast.info("Installation dismissed.");
      }
    } else if (platform === "ios") {
      // iOS: show instructions to use Share → Add to Home Screen
      toast.info("Tap Share → Add to Home Screen to install the app.");
    } else {
      toast.info("Installation not available on this browser.");
    }
  }, [deferredPrompt, platform]);

  // Request push notification permission and subscribe
  const enablePushNotifications = useCallback(async () => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      toast.error("Push notifications are not supported on this browser.");
      return;
    }

    const vapidKey = getVAPIDKey();
    if (!vapidKey) {
      toast.error("Push notifications are not configured. Set VITE_VAPID_PUBLIC_KEY.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);

      if (permission !== "granted") {
        toast.error("Push notification permission was not granted.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });

      setPushSubscription(subscription);

      // Send subscription to Supabase
      await subscribeToPush(subscription);

      toast.success("Push notifications enabled!");
    } catch (err) {
      console.error("[usePWA] Failed to enable push notifications:", err);
      toast.error("Failed to enable push notifications.");
    }
  }, []);

  // Disable push notifications
  const disablePushNotifications = useCallback(async () => {
    if (pushSubscription) {
      await pushSubscription.unsubscribe();
      setPushSubscription(null);
      await unsubscribeFromPush(pushSubscription.endpoint);
      toast.success("Push notifications disabled.");
    }
  }, [pushSubscription]);

  return {
    isOnline,
    isInstallable,
    isInstalled,
    isIOS: platform === "ios",
    isAndroid: platform === "android",
    platform,
    deferredPrompt,
    pushSubscription,
    pushPermission,
    installPWA,
    enablePushNotifications,
    disablePushNotifications,
  };
}

function getVAPIDKey(): Uint8Array | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const vapidPublicKey = (env.VITE_VAPID_PUBLIC_KEY ?? "").trim();
  if (!vapidPublicKey) return null;

  const base64 = vapidPublicKey
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(vapidPublicKey.length / 4) * 4, "=");
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}
