import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Calendar,
  MessageCircle,
  FileText,
  ShieldAlert,
  Settings,
  User,
  UserPlus,
  Upload,
  LogOut,
  Menu,
  ChevronRight,
} from "lucide-react";
import { EmergencyFAB } from "./EmergencyFAB";
import { EmergencyHeader } from "./EmergencyHeader";
import { getCurrentUser, signOut, setRole, type UserRole } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles: UserRole[];
}

const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard, roles: ["student"] },
  { label: "Book a Slot", href: "/student/book", icon: Calendar, roles: ["student"] },
  { label: "Messages", href: "/student/messages", icon: MessageCircle, roles: ["student"] },
  { label: "Resources", href: "/student/resources", icon: FileText, roles: ["student"] },
];

const COUNSELOR_NAV: NavItem[] = [
  { label: "Dashboard", href: "/counselor/dashboard", icon: LayoutDashboard, roles: ["counselor"] },
  { label: "Availability", href: "/counselor/availability", icon: Calendar, roles: ["counselor"] },
  { label: "Session Records", href: "/counselor/session/new", icon: FileText, roles: ["counselor"] },
  { label: "Documents", href: "/counselor/documents/upload", icon: Upload, roles: ["counselor"] },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Admin", href: "/admin", icon: ShieldAlert, roles: ["admin"] },
];

function getNavItems(role: UserRole): NavItem[] {
  const all: NavItem[] = [...STUDENT_NAV, ...COUNSELOR_NAV, ...ADMIN_NAV];
  return all.filter((item) => item.roles.includes(role));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = getCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const navItems = getNavItems(user.role);
  const isMobile = window.innerWidth < 768;

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  const handleRoleChange = (role: UserRole) => {
    setRole(role);
    setRoleMenuOpen(false);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Bottom Nav */}
      {isMobile && (
        <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 flex items-center justify-center z-40">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "flex flex-col items-center justify-center w-full h-full text-sm font-medium transition-colors",
                  isActive
                    ? "text-teal-600"
                    : "text-slate-500 hover:text-teal-600"
                )}
              >
                <item.icon className={cn("w-5 h-5 mb-0.5", isActive && "text-teal-600")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Desktop Layout */}
      {!isMobile && (
        <div className="flex h-screen overflow-hidden">
          {/* Sidebar */}
          <aside className="w-64 bg-white border-r border-slate-200 flex-shrink-0 z-20">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 leading-tight">
                    {user.name}
                  </h2>
                  <p className="text-xs text-slate-500">{user.role}</p>
                </div>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                        isActive
                          ? "bg-teal-50 text-teal-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="p-6 border-t border-slate-200 mt-auto">
              <button
                onClick={handleSignOut}
                className="flex items-center gap-3 w-full px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="p-2 text-slate-500 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                  aria-label="Toggle sidebar"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <h1 className="text-xl font-semibold text-slate-900 font-heading">
                  Campus Counseling
                </h1>
              </div>
              <div className="flex items-center gap-3">
                <EmergencyHeader />
                <div className="relative">
                  <button
                    onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-full text-sm font-medium text-slate-700 transition-colors"
                    aria-haspopup="true"
                    aria-expanded={roleMenuOpen}
                  >
                    <User className="w-4 h-4" />
                    <span>{user.name}</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                  {roleMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-2 z-50">
                      <div className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Switch Role (Demo)
                      </div>
                      {["student", "counselor", "admin"].map((role) => (
                        <button
                          key={role}
                          onClick={() => handleRoleChange(role as UserRole)}
                          className={cn(
                            "flex items-center gap-3 w-full px-4 py-2 text-sm transition-colors",
                            user.role === role
                              ? "bg-teal-50 text-teal-700"
                              : "text-slate-600 hover:bg-slate-100"
                          )}
                        >
                          {role.charAt(0).toUpperCase() + role.slice(1)}
                          {user.role === role && (
                            <span className="ml-auto text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full">
                              Active
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* Content */}
            <main className="flex-1 overflow-y-auto p-6">
              {children}
            </main>
          </div>
        </div>
      )}

      {/* Mobile Header */}
      {isMobile && (
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 shrink-0 z-20">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-slate-500 hover:text-slate-700 rounded-lg hover:bg-slate-100"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold text-slate-900 font-heading">
            Campus Counseling
          </h1>
          <div className="flex items-center gap-2">
            <EmergencyHeader />
          </div>
        </header>
      )}

      {/* Mobile Sidebar Overlay */}
      {isMobile && sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
      )}

      {isMobile && sidebarOpen && (
        <div className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 z-40 flex flex-col">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 leading-tight">
                  {user.name}
                </h2>
                <p className="text-xs text-slate-500">{user.role}</p>
              </div>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors block",
                      isActive
                        ? "bg-teal-50 text-teal-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="p-6 border-t border-slate-200 mt-auto">
            <button
              onClick={handleSignOut}
              className="flex items-center gap-3 w-full px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Emergency FAB on mobile */}
      {isMobile && <EmergencyFAB />}

      {children}
    </div>
  );
}