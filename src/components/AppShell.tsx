import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Calendar,
  MessageCircle,
  BookOpen,
  ShieldAlert,
  Settings,
  User,
  Upload,
  FileCheck,
  LogOut,
  Brain,
  FileText,
} from "lucide-react";
import { EmergencyFAB } from "./EmergencyFAB";
import { EmergencyHeader } from "./EmergencyHeader";
import { DemoBanner } from "./DemoBanner";
import { NotificationBell } from "./NotificationBell";
import { ActiveSessionsIndicator } from "./ActiveSessionsIndicator";
import { RealtimeNotificationToast } from "./RealtimeNotificationToast";
import { OfflineIndicator } from "./OfflineIndicator";
import { SyncStatusIndicator } from "./SyncStatusIndicator";
import { ThemeToggle } from "./ThemeToggle";
import { getCurrentUser, signOut, type UserRole } from "@/lib/auth";
import { listConversations } from "@/lib/api";
import { consumeReseededNotice, subscribeToStore } from "@/lib/store";
import { subscribeToRealtimeConversations } from "@/lib/supabaseApi";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard, roles: ["student"] },
  { label: "Book Slot", href: "/student/book", icon: Calendar, roles: ["student"] },
  { label: "Counselors", href: "/student/counselors", icon: User, roles: ["student"] },
  { label: "Messages", href: "/student/messages", icon: MessageCircle, roles: ["student"] },
  { label: "Resources", href: "/student/resources", icon: BookOpen, roles: ["student"] },

  { label: "Dashboard", href: "/counselor/dashboard", icon: LayoutDashboard, roles: ["counselor"] },
  { label: "Availability", href: "/counselor/availability", icon: Calendar, roles: ["counselor"] },
  { label: "Messages", href: "/counselor/messages", icon: MessageCircle, roles: ["counselor"] },
  { label: "Session Notes", href: "/counselor/session", icon: FileText, roles: ["counselor"] },
  { label: "Upload Doc", href: "/counselor/documents/upload", icon: Upload, roles: ["counselor"] },
  { label: "Review Doc", href: "/counselor/documents/review", icon: FileCheck, roles: ["counselor"] },

  { label: "Admin Console", href: "/admin", icon: ShieldAlert, roles: ["admin"] },

  { label: "Settings", href: "/settings", icon: Settings, roles: ["student", "counselor", "admin"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = getCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [, setRefresh] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const loadUnreadCount = useCallback(async () => {
    if (!user.id || (user.role !== "student" && user.role !== "counselor")) {
      setUnreadMessages(0);
      return;
    }
    try {
      const convs = await listConversations(user.id);
      const total = convs.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
      setUnreadMessages(total);
    } catch {
      // Ignore transient errors in nav badge polling
    }
  }, [user.id, user.role]);

  useEffect(() => {
    if (consumeReseededNotice()) {
      toast.info("Demo data was reset to defaults.");
    }
  }, []);

  useEffect(() => {
    void loadUnreadCount();
    const unsubStore = subscribeToStore((cols) => {
      if (cols.includes("conversations") || cols.includes("messages") || cols.includes("bookings")) {
        void loadUnreadCount();
      }
    });
    const unsubRealtime = subscribeToRealtimeConversations(() => {
      void loadUnreadCount();
    });
    return () => {
      unsubStore();
      unsubRealtime();
    };
  }, [loadUnreadCount, location.pathname]);

  const navItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const handleSignOut = () => {
    signOut();
    setRefresh((r) => r + 1);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <DemoBanner />
      <RealtimeNotificationToast />
      <OfflineIndicator />
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Desktop Left Side Navigation */}
        <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:top-[33px] md:bottom-0 bg-muted border-r border-border z-30">
          <div className="p-6 flex items-center gap-3 border-b border-border">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-heading font-semibold text-sm text-foreground leading-tight">
                Campus Psychology Consultation Platform
              </p>
              <p className="text-xs text-muted-foreground capitalize mt-0.5">{user.role} portal</p>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
            {navItems.map((item) => {
              const isActive =
                location.pathname === item.href ||
                (item.href !== "/settings" && location.pathname.startsWith(item.href + "/"));
              const isMessages = item.label === "Messages";
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                    isActive
                      ? "bg-teal-700 text-white shadow-sm"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isMessages && unreadMessages > 0 && (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[11px] font-bold leading-none shrink-0",
                        isActive
                          ? "bg-background text-teal-800"
                          : "bg-teal-700 text-white"
                      )}
                      aria-label={`${unreadMessages} unread messages`}
                    >
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-border space-y-3">
            <div className="flex items-center gap-3 px-2">
              <div className="w-8 h-8 rounded-full bg-background border border-border flex items-center justify-center text-teal-700 shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2.5 w-full px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 rounded-xl transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 md:pl-64 flex flex-col min-h-full">
          {/* Top Header */}
          <header className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border px-4 md:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 md:hidden min-w-0">
              <ThemeToggle />
              <Brain className="w-5 h-5 text-teal-700 shrink-0" />
              <span className="font-heading font-semibold text-sm text-foreground truncate">
                Campus Psychology Platform
              </span>
            </div>
            <div className="hidden md:block text-sm text-muted-foreground">
              All times displayed in <span className="font-medium text-foreground">IST (Asia/Kolkata)</span>
            </div>

            <div className="flex items-center gap-2">
              <SyncStatusIndicator />
              <NotificationBell />
              <ActiveSessionsIndicator />
              <div className="hidden md:block">
                {user.role === "student" && <EmergencyHeader />}
              </div>
              <ThemeToggle />
              <Link
                to="/settings"
                className="md:hidden p-2 rounded-lg text-foreground hover:bg-muted"
                aria-label="Settings"
              >
                <Settings className="w-5 h-5" />
              </Link>
            </div>
          </header>

          <main className="flex-1 p-4 md:p-8 pb-24 md:pb-10 max-w-6xl w-full mx-auto space-y-6">
            {children}
          </main>
        </div>

        {/* Mobile Bottom Navigation */}
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-background border-t border-border flex items-center justify-around px-1 z-40"
          aria-label="Mobile navigation"
        >
          {navItems.slice(0, 5).map((item) => {
            const isActive =
              location.pathname === item.href ||
              (item.href !== "/settings" && location.pathname.startsWith(item.href + "/"));
            const isMessages = item.label === "Messages";
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 h-full text-[11px] font-medium transition-colors px-1",
                  isActive ? "text-teal-700" : "text-muted-foreground hover:text-teal-700"
                )}
              >
                <div className="relative">
                  <item.icon className="w-5 h-5 mb-0.5" />
                  {isMessages && unreadMessages > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Mobile Emergency FAB */}
        {user.role === "student" && <EmergencyFAB />}
      </div>
    </div>
  );
}
