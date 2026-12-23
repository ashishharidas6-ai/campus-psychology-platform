import { useState } from "react";
import { Bell, LogOut, KeyRound, GraduationCap, Save } from "lucide-react";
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
import { toast } from "sonner";

export default function Settings() {
  const [user, setUser] = useState(() => getCurrentUser());
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(true);
  const [newPassword, setNewPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);

  // Student academic profile state
  const nameParts = user.name.trim().split(/\s+/);
  const [firstname, setFirstname] = useState(user.firstname || nameParts[0] || "");
  const [lastname, setLastname] = useState(
    user.lastname || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "")
  );
  const [year, setYear] = useState(String(user.year || 1));
  const [semester, setSemester] = useState(String(user.semester || 1));
  const [batch, setBatch] = useState(user.batch || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.id) return;
    setSavingProfile(true);
    try {
      const updated = await updateStudentProfile({
        userId: user.id,
        email: user.email,
        firstname,
        lastname,
        year: Number(year),
        semester: Number(semester),
        batch,
        avatarUrl: user.avatarUrl,
      });
      setUser(updated);
      toast.success("Student profile updated successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = () => {
    toast.success("Preferences updated successfully");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.id) return;
    setChangingPw(true);
    try {
      await changePassword(user.id, newPassword);
      setNewPassword("");
      toast.success("Password updated successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setChangingPw(false);
    }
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
          Manage your account profile, password, and notification preferences.
        </p>
      </div>

      {/* Profile Card */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            User Profile
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Campus Psychology Consultation Platform account details
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#EEF5F4] border border-[#D4E4E1]">
            <div className="flex items-center gap-4">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-12 h-12 rounded-full border border-[#D4E4E1] object-cover shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-white border border-[#D4E4E1] flex items-center justify-center text-teal-700 font-bold text-lg shrink-0">
                  {user.name.charAt(0)}
                </div>
              )}
              <div>
                <p className="font-semibold text-[#1B2F3A] text-base">{user.name}</p>
                <p className="text-xs text-slate-600">{user.email}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-700 text-white uppercase tracking-wider">
                    {user.role}
                  </span>
                  {user.role === "student" && user.batch && (
                    <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full bg-white border border-[#D4E4E1] text-slate-700">
                      Year {user.year || 1} • S{user.semester || 1} • {user.batch}
                    </span>
                  )}
                </div>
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

      {/* Academic Profile Editing (Students) */}
      {user.role === "student" && (
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-teal-700" />
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                Academic Profile
              </CardTitle>
            </div>
            <CardDescription className="text-slate-600 text-sm">
              Update your name, year, semester, and batch details
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="First Name" id="profile-firstname" required>
                  <Input
                    id="profile-firstname"
                    required
                    value={firstname}
                    onChange={(e) => setFirstname(e.target.value)}
                    placeholder="First name"
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>

                <FormField label="Last Name" id="profile-lastname" required>
                  <Input
                    id="profile-lastname"
                    required
                    value={lastname}
                    onChange={(e) => setLastname(e.target.value)}
                    placeholder="Last name"
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Year</Label>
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
            Preferences
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Configure notifications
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

          <div className="flex justify-end pt-2">
            <Button
              onClick={handleSavePreferences}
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
