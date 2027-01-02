import { useState } from "react";
import { Bell, LogOut, KeyRound, GraduationCap, Save, Smartphone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField } from "@/components/FormField";
import { changePassword, getCurrentUser, signOut, updateStudentProfile } from "@/lib/auth";
import { usePWA } from "@/hooks/usePWA";
import { getStoredNotificationPreferences, saveNotificationPreferences, type NotificationPreferences } from "@/lib/push";
import { toast } from "sonner";

export default function Settings() {
  const [user, setUser] = useState(() => getCurrentUser());
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(true);
  const [newPassword, setNewPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);
  const { isInstalled, installPWA, pushSubscription, enablePushNotifications } = usePWA();
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(getStoredNotificationPreferences());

  const handleNotifPrefChange = async (key: keyof NotificationPreferences, value: boolean) => {
    const updated = { ...notifPrefs, [key]: value };
    setNotifPrefs(updated);
    await saveNotificationPreferences(updated);
    toast.success("Notification preferences updated");
  };

  const nameParts = user.name.trim().split(/\s+/);
  const [firstname, setFirstname] = useState(user.firstname || nameParts[0] || "");
  const [lastname, setLastname] = useState(
    user.lastname || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "")
  );
  const [year, setYear] = useState(String(user.year || 1));
  const [semester, setSemester] = useState(String(user.semester || 1));
  const [batch, setBatch] = useState(user.batch || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updatedUser = await updateStudentProfile({
        userId: user.id,
        email: user.email,
        firstname,
        lastname,
        year: parseInt(year, 10),
        semester: parseInt(semester, 10),
        batch,
        avatarUrl: user.avatarUrl,
      });
      setUser(updatedUser);
      toast.success("Academic profile updated successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    setChangingPw(true);
    try {
      await changePassword(user.id, newPassword);
      toast.success("Password updated successfully");
      setNewPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setChangingPw(false);
    }
  };

  const handleSavePreferences = () => {
    toast.success("Preferences saved successfully");
  };

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between border-b border-[#D4E4E1] pb-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-[#1B2F3A]">
            Settings & Account
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage your profile, security, and notification preferences
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleSignOut}
          className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl gap-2 text-xs font-semibold"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </Button>
      </div>

      {/* Account Info Card */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Account Information
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Your registered campus credentials and role
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-[#EEF5F4] rounded-xl border border-[#D4E4E1]">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Full Name</span>
              <span className="text-sm font-medium text-[#1B2F3A]">{user.name}</span>
            </div>
            <div className="p-3.5 bg-[#EEF5F4] rounded-xl border border-[#D4E4E1]">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Campus Email</span>
              <span className="text-sm font-medium text-[#1B2F3A]">{user.email}</span>
            </div>
            <div className="p-3.5 bg-[#EEF5F4] rounded-xl border border-[#D4E4E1]">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Role / Portal</span>
              <span className="text-sm font-medium text-[#1B2F3A] capitalize">{user.role}</span>
            </div>
            <div className="p-3.5 bg-[#EEF5F4] rounded-xl border border-[#D4E4E1]">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Authentication</span>
              <span className="text-sm font-medium text-[#1B2F3A]">Secure Session (Encrypted)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Student Academic Profile (Only for students) */}
      {user.role === "student" && (
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-teal-700" />
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                Academic Profile & Department
              </CardTitle>
            </div>
            <CardDescription className="text-slate-600 text-sm">
              Keep your year, semester, and batch details up to date for counseling records
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="First Name" id="profile-firstname" required>
                  <Input
                    id="profile-firstname"
                    required
                    value={firstname}
                    onChange={(e) => setFirstname(e.target.value)}
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>

                <FormField label="Last Name" id="profile-lastname" required>
                  <Input
                    id="profile-lastname"
                    required
                    value={lastname}
                    onChange={(e) => setLastname(e.target.value)}
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Year of Study</Label>
                  <Select value={year} onValueChange={setYear}>
                    <SelectTrigger className="bg-white border-[#D4E4E1] rounded-xl">
                      <SelectValue placeholder="Year" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1st Year</SelectItem>
                      <SelectItem value="2">2nd Year</SelectItem>
                      <SelectItem value="3">3rd Year</SelectItem>
                      <SelectItem value="4">4th Year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Semester</Label>
                  <Select value={semester} onValueChange={setSemester}>
                    <SelectTrigger className="bg-white border-[#D4E4E1] rounded-xl">
                      <SelectValue placeholder="Semester" />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          S{s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <FormField label="Batch" id="profile-batch" required>
                  <Input
                    id="profile-batch"
                    required
                    value={batch}
                    onChange={(e) => setBatch(e.target.value)}
                    placeholder="e.g. CSE-A"
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={savingProfile}
                  className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Change Password */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Security
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Update your account password (hashed with PBKDF2 + per-user salt)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <FormField label="New Password (min 8 characters)" id="new-password" required>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
            </div>
            <Button
              type="submit"
              disabled={changingPw || newPassword.length < 8}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl"
            >
              <KeyRound className="w-4 h-4 mr-2" />
              {changingPw ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Preferences & Push Notifications
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Manage mobile push notifications and alert categories
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 rounded-xl bg-[#EEF5F4] border border-[#D4E4E1] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-700" />
                <span className="font-semibold text-sm text-[#1B2F3A]">Mobile App & Push Subscriptions</span>
              </div>
              <p className="text-xs text-slate-600">
                {isInstalled
                  ? "App is running as an installed PWA on your device."
                  : "Install our PWA on your mobile home screen to receive background push alerts."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!isInstalled && (
                <Button
                  onClick={() => installPWA()}
                  size="sm"
                  className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-xl"
                >
                  Install App
                </Button>
              )}
              <Button
                onClick={async () => {
                  try {
                    await enablePushNotifications();
                  } catch {
                    toast.error("Failed to enable push notifications");
                  }
                }}
                size="sm"
                variant={pushSubscription ? "outline" : "default"}
                className="text-xs font-semibold rounded-xl border-[#D4E4E1]"
              >
                {pushSubscription ? "Push Active ✓" : "Enable Push"}
              </Button>
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-[#D4E4E1]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Granular Notification Categories
            </h3>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium text-[#1B2F3A] text-sm">
                  Appointment Reminders & Slot Updates
                </Label>
                <p className="text-xs text-slate-500">
                  Get notified when a counselor accepts or updates your 3-day rolling slot.
                </p>
              </div>
              <Switch
                checked={notifPrefs.appointments}
                onCheckedChange={(val) => handleNotifPrefChange("appointments", val)}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium text-[#1B2F3A] text-sm">
                  New Chat Messages from Counselors
                </Label>
                <p className="text-xs text-slate-500">
                  Receive push alerts when you receive a message in your confidential chat.
                </p>
              </div>
              <Switch
                checked={notifPrefs.messages}
                onCheckedChange={(val) => handleNotifPrefChange("messages", val)}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium text-[#1B2F3A] text-sm">
                  Emergency Alerts & Announcements
                </Label>
                <p className="text-xs text-slate-500">
                  Urgent campus safety and mental health broadcast alerts.
                </p>
              </div>
              <Switch
                checked={notifPrefs.emergencyAlerts}
                onCheckedChange={(val) => handleNotifPrefChange("emergencyAlerts", val)}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium text-[#1B2F3A] text-sm">
                  Emergency Notifications to Counselor by Student
                </Label>
                <p className="text-xs text-slate-500">
                  Instant push alerts for counselors on duty when an emergency SOS is triggered.
                </p>
              </div>
              <Switch
                checked={notifPrefs.counselorPings}
                onCheckedChange={(val) => handleNotifPrefChange("counselorPings", val)}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
