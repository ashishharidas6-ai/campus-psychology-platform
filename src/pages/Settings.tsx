import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, Mail, LogOut, ShieldAlert, Settings as SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser, signOut, setRole, type UserRole } from "@/lib/auth";
import { toast } from "@/components/ui/sonner";

export default function Settings() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const handleSignOut = () => {
    signOut();
    toast.success("Signed out successfully");
    navigate("/");
  };

  const handleRoleChange = (role: UserRole) => {
    setRole(role);
    setRoleMenuOpen(false);
    toast.success(`Role switched to ${role}`);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/")} size="sm">
          ← Back to Landing
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Settings
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* Profile Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Profile
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Manage your account settings
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-white">
                <div className="w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center text-teal-600">
                  <User className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900">{user.name}</p>
                  <p className="text-xs text-slate-500">{user.role}</p>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase">
                  College Email
                </label>
                <p className="text-sm text-slate-900">{user.email}</p>
                <p className="text-xs text-slate-400 italic">
                  Read-only - cannot be changed
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase">
                  College
                </label>
                <p className="text-sm text-slate-900">{user.college}</p>
              </div>

              {user.studentId && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase">
                    Student ID
                  </label>
                  <p className="text-sm text-slate-900">{user.studentId}</p>
                </div>
              )}

              {user.employeeId && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase">
                    Employee ID
                  </label>
                  <p className="text-sm text-slate-900">{user.employeeId}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Role Toggle (Demo) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Role (Demo Mode)
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Switch between roles to view different dashboards
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3">
              {["student", "counselor", "admin"].map((role) => (
                <button
                  key={role}
                  onClick={() => handleRoleChange(role as UserRole)}
                  className={`
                    flex items-center justify-between w-full px-4 py-3 rounded-lg border transition-colors
                    ${user.role === role
                      ? "bg-teal-50 border-teal-200 text-teal-700"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {role === "student" && <User className="w-4 h-4" />}
                    {role === "counselor" && <ShieldAlert className="w-4 h-4" />}
                    {role === "admin" && <SettingsIcon className="w-4 h-4" />}
                    <span className="font-medium">
                      {role.charAt(0).toUpperCase() + role.slice(1)}
                    </span>
                  </div>
                  {user.role === role && (
                    <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full">
                      Active
                    </span>
                  )}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Sign Out */}
        <Card>
          <CardContent className="pt-0 p-6">
            <Button
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 text-red-600 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}