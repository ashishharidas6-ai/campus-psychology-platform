import { useState } from "react";
import { User, Shield, Bell, Moon, Sun, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { getCurrentUser, signOut } from "@/lib/auth";
import { toast } from "sonner";

export default function Settings() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  const handleSave = () => {
    toast.success("Preferences updated successfully");
  };

  const handleSignOut = () => {
    signOut();
    toast.success("Signed out successfully");
    navigate("/");
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Settings & Preferences
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Manage your account profile and notification preferences.
        </p>
      </div>

      {/* Profile Card */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            User Profile
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Springfield College account details
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#EEF5F4] border border-[#D4E4E1]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-white border border-[#D4E4E1] flex items-center justify-center text-teal-700 font-bold text-lg shrink-0">
                {user.name.charAt(0)}
              </div>
              <div>
                <p className="font-semibold text-[#1B2F3A] text-base">{user.name}</p>
                <p className="text-xs text-slate-600">{user.email}</p>
                <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-700 text-white uppercase tracking-wider">
                  {user.role}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={handleSignOut}
              className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Preferences
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Configure notifications and display options
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-teal-700" />
              <div>
                <Label htmlFor="notifications" className="font-medium text-[#1B2F3A] text-sm">
                  Session Reminders & Notifications
                </Label>
                <p className="text-xs text-slate-600">Receive alerts for upcoming counseling slots</p>
              </div>
            </div>
            <Switch
              id="notifications"
              checked={notifications}
              onCheckedChange={setNotifications}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {darkMode ? <Moon className="w-5 h-5 text-teal-700" /> : <Sun className="w-5 h-5 text-teal-700" />}
              <div>
                <Label htmlFor="dark-mode" className="font-medium text-[#1B2F3A] text-sm">
                  High Contrast / Dark Mode (Demo)
                </Label>
                <p className="text-xs text-slate-600">Toggle website color theme</p>
              </div>
            </div>
            <Switch
              id="dark-mode"
              checked={darkMode}
              onCheckedChange={(checked) => {
                setDarkMode(checked);
                toast.info("Theme preference updated");
              }}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button
              onClick={handleSave}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
            >
              Save Preferences
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
