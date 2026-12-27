import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Brain, Shield, Calendar, UserCheck, ArrowRight, Lock, Mail, Info, Chrome, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmergencyHeader } from "@/components/EmergencyHeader";
import { DemoBanner } from "@/components/DemoBanner";
import { signIn, signInWithGoogle } from "@/lib/auth";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";

export default function Landing() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState<"student" | "counselor" | "admin" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to start Google Sign-In";
      setErrorMsg(msg);
      toast.error(msg);
      setGoogleLoading(false);
    }
  };

  const openLogin = (portal: "student" | "counselor" | "admin") => {
    setSelectedPortal(portal);
    setErrorMsg(null);
    if (portal === "student") {
      setEmail("student@springfield.edu");
    } else if (portal === "counselor") {
      setEmail("sarah.johnson@springfield.edu");
    } else {
      setEmail("admin@springfield.edu");
    }
    setPassword("password123");
    setLoginModalOpen(true);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const user = await signIn(email, password);
      toast.success(`Signed in as ${user.name}`);
      setLoginModalOpen(false);

      if (user.role === "student") {
        navigate("/student/dashboard");
      } else if (user.role === "counselor") {
        navigate("/counselor/dashboard");
      } else {
        navigate("/admin");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Email or password is incorrect";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const demoCredentials = {
    student: { email: "student@springfield.edu", password: "password123" },
    counselor: { email: "sarah.johnson@springfield.edu", password: "password123" },
    admin: { email: "admin@springfield.edu", password: "password123" },
  };

  return (
    <div className="min-h-screen bg-white text-[#1B2F3A] flex flex-col">
      <DemoBanner />

      {/* Header */}
      <header className="border-b border-[#D4E4E1] px-3 md:px-12 h-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-teal-700 text-white flex items-center justify-center shadow-sm shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="font-heading font-bold text-xs md:text-lg text-[#1B2F3A] block truncate">
              Campus Psychology Platform
            </span>
            <span className="text-[11px] md:text-xs text-slate-500 block truncate">Confidential Counseling</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <EmergencyHeader />
          {isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="text-[#1B2F3A] hover:bg-[#EEF5F4] rounded-lg"
              aria-label="Install App"
              title="Install App"
            >
              <Download className="w-4 h-4" />
            </Button>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-12 md:py-20 flex flex-col items-center text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF5F4] border border-[#D4E4E1] text-teal-800 text-xs font-semibold">
          <Shield className="w-4 h-4 text-teal-700 shrink-0" />
          <span className="truncate">Campus Psychology Consultation • IST</span>
        </div>

        <div className="space-y-4 max-w-3xl">
          <h1 className="text-3xl md:text-6xl font-heading font-bold text-[#1B2F3A] leading-tight">
            Your Safe Space for Wellness & Counseling Support
          </h1>
          <p className="text-base md:text-lg text-slate-600 leading-relaxed">
            Connect with campus counselors, schedule 3-day rolling appointments, and access mental health resources.
          </p>
        </div>

        {/* Portal Login Cards */}
        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 text-left">
          <Card className="rounded-3xl border-[#D4E4E1] hover:border-teal-600 transition-all shadow-sm bg-[#EEF5F4]/40 flex flex-col justify-between">
            <CardHeader>
              <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center mb-2 shadow-sm">
                <Calendar className="w-6 h-6" />
              </div>
              <CardTitle className="font-heading text-xl text-[#1B2F3A]">Student Portal</CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Request open slots, message counselors, and explore wellness guides.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className="w-full bg-teal-700 hover:bg-teal-800 text-white rounded-xl gap-2 font-semibold shadow-sm"
              >
                <Chrome className="w-4 h-4" />
                <span>{googleLoading ? "Connecting..." : "Google (@tkmce.ac.in)"}</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => openLogin("student")}
                className="w-full border-[#D4E4E1] bg-white hover:bg-slate-50 text-[#1B2F3A] rounded-xl gap-2 font-semibold"
              >
                <span>Demo / Email Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-[#D4E4E1] hover:border-teal-600 transition-all shadow-sm bg-[#EEF5F4]/40 flex flex-col justify-between">
            <CardHeader>
              <div className="w-12 h-12 rounded-2xl bg-[#1B2F3A] text-white flex items-center justify-center mb-2 shadow-sm">
                <UserCheck className="w-6 h-6" />
              </div>
              <CardTitle className="font-heading text-xl text-[#1B2F3A]">Counselor Portal</CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Manage 3-day availability, review slot requests, record session notes, and verify PDFs.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => openLogin("counselor")}
                className="w-full bg-[#1B2F3A] hover:bg-slate-800 text-white rounded-xl gap-2 font-semibold shadow-sm"
              >
                <span>Counselor Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-[#D4E4E1] hover:border-teal-600 transition-all shadow-sm bg-[#EEF5F4]/40 flex flex-col justify-between">
            <CardHeader>
              <div className="w-12 h-12 rounded-2xl bg-teal-800 text-white flex items-center justify-center mb-2 shadow-sm">
                <Shield className="w-6 h-6" />
              </div>
              <CardTitle className="font-heading text-xl text-[#1B2F3A]">Admin Console</CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Manage on-duty emergency roster, invite counselors, and moderate wellness resources.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => openLogin("admin")}
                className="w-full bg-teal-800 hover:bg-teal-900 text-white rounded-xl gap-2 font-semibold shadow-sm"
              >
                <span>Admin Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Login Dialog */}
      <Dialog open={loginModalOpen} onOpenChange={setLoginModalOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl border-[#D4E4E1] p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-heading font-bold text-[#1B2F3A] capitalize">
              {selectedPortal} Sign In
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-sm">
              Enter your credentials to sign in (5 failed attempts triggers a 5-minute lockout).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleLoginSubmit} className="space-y-4 mt-2">
            {selectedPortal === "student" && (
              <div className="space-y-3 pb-2 border-b border-[#D4E4E1]">
                <Button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading}
                  className="w-full bg-teal-700 hover:bg-teal-800 text-white rounded-xl gap-2 text-xs font-semibold"
                >
                  <Chrome className="w-4 h-4" />
                  <span>{googleLoading ? "Redirecting to Google..." : "Continue with Google (@tkmce.ac.in)"}</span>
                </Button>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>First time here?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginModalOpen(false);
                      navigate("/register");
                    }}
                    className="text-teal-700 hover:underline font-semibold"
                  >
                    Register with @tkmce.ac.in OTP
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-xs font-semibold text-slate-700">
                Campus Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                <Input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 bg-slate-50 border-[#D4E4E1] rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                <Input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 bg-slate-50 border-[#D4E4E1] rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLoginModalOpen(false)}
                className="border-[#D4E4E1] rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-semibold px-5"
              >
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </div>

            {selectedPortal && (
              <div className="mt-4 p-3.5 bg-[#EEF5F4] border border-[#D4E4E1] rounded-xl text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-teal-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-teal-700" />
                  <span>Sample Credentials (Demo Only):</span>
                </div>
                <p>
                  <strong className="text-slate-900">Email:</strong> {demoCredentials[selectedPortal].email}
                </p>
                <p>
                  <strong className="text-slate-900">Password:</strong> {demoCredentials[selectedPortal].password}
                </p>
              </div>
            )}
          </form>
        </DialogContent>
      </Dialog>

      <footer className="border-t border-[#D4E4E1] py-6 px-6 text-center text-xs text-slate-500">
        Campus Psychology Consultation Platform • All times in IST (Asia/Kolkata)
      </footer>

      <PWAInstallPrompt />
    </div>
  );
}
