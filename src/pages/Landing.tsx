import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HeartHandshake, Shield, Calendar, BookOpen, UserCheck, ArrowRight, Lock, Mail, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmergencyHeader } from "@/components/EmergencyHeader";
import { setRole } from "@/lib/auth";
import { toast } from "sonner";

export default function Landing() {
  const navigate = useNavigate();
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState<"student" | "counselor" | "admin" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const openLogin = (portal: "student" | "counselor" | "admin") => {
    setSelectedPortal(portal);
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

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPortal) return;
    setLoading(true);

    setTimeout(() => {
      setRole(selectedPortal);
      toast.success(`Successfully signed in as ${selectedPortal}`);
      setLoading(false);
      setLoginModalOpen(false);

      if (selectedPortal === "student") {
        navigate("/student/dashboard");
      } else if (selectedPortal === "counselor") {
        navigate("/counselor/dashboard");
      } else {
        navigate("/admin");
      }
    }, 400);
  };

  const demoCredentials = {
    student: { email: "student@springfield.edu", password: "password123" },
    counselor: { email: "sarah.johnson@springfield.edu", password: "password123" },
    admin: { email: "admin@springfield.edu", password: "password123" },
  };

  return (
    <div className="min-h-screen bg-white text-[#1B2F3A] flex flex-col">
      {/* Header */}
      <header className="border-b border-[#D4E4E1] px-4 md:px-12 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-700 text-white flex items-center justify-center shadow-sm">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <div>
            <span className="font-heading font-bold text-lg text-[#1B2F3A] block">
              Campus Care
            </span>
            <span className="text-xs text-slate-500">Springfield College Consultation</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <EmergencyHeader />
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-12 md:py-20 flex flex-col items-center text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF5F4] border border-[#D4E4E1] text-teal-800 text-xs font-semibold">
          <Shield className="w-4 h-4 text-teal-700" />
          <span>Confidential & Secure Campus Mental Health Platform</span>
        </div>

        <div className="space-y-4 max-w-3xl">
          <h1 className="text-4xl md:text-6xl font-heading font-bold text-[#1B2F3A] leading-tight">
            Your Safe Space for Wellness & Counseling Support
          </h1>
          <p className="text-base md:text-lg text-slate-600 leading-relaxed">
            Connect with licensed campus counselors, schedule 3-day rolling appointments, and access professional mental health resources in IST timezone.
          </p>
        </div>

        {/* Portal Switcher & Login Cards */}
        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 text-left">
          <Card className="rounded-3xl border-[#D4E4E1] hover:border-teal-600 transition-all shadow-sm bg-[#EEF5F4]/40 flex flex-col justify-between">
            <CardHeader>
              <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center mb-2 shadow-sm">
                <Calendar className="w-6 h-6" />
              </div>
              <CardTitle className="font-heading text-xl text-[#1B2F3A]">Student Portal</CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Book confidential slots, message counselors, upload documents, and explore wellness guides.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => openLogin("student")}
                className="w-full bg-teal-700 hover:bg-teal-800 text-white rounded-xl gap-2 font-semibold shadow-sm"
              >
                <span>Student Login</span>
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
                Manage appointment requests, maintain clinical notes, and review student documents.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => openLogin("counselor")}
                className="w-full bg-[#1B2F3A] hover:bg-slate-800 text-white rounded-xl gap-2 font-semibold shadow-sm"
              >
                <span>Counselor Login</span>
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
                Oversee emergency roster, invite licensed counselors, and moderate wellness resources.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => openLogin("admin")}
                className="w-full bg-teal-800 hover:bg-teal-900 text-white rounded-xl gap-2 font-semibold shadow-sm"
              >
                <span>Admin Login</span>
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
              {selectedPortal} Login
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-sm">
              Enter your Springfield College credentials to securely access your portal.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleLoginSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-xs font-semibold text-slate-700">
                Campus Email or ID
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

            {/* Demo Credentials Comment Box */}
            {selectedPortal && (
              <div className="mt-4 p-3.5 bg-[#EEF5F4] border border-[#D4E4E1] rounded-xl text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-teal-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-teal-700" />
                  <span>Demo Credentials (Testing Purposes):</span>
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
        Springfield College Campus Psychology Consultation Platform • All times in IST
      </footer>
    </div>
  );
}
