import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Brain,
  CheckCircle2,
  Mail,
  User as UserIcon,
  GraduationCap,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { EmergencyHeader } from "@/components/EmergencyHeader";
import {
  ALLOWED_CAMPUS_DOMAIN,
  completeStudentRegistration,
  getPendingGoogleProfile,
  isAllowedCampusEmail,
  sendRegistrationOtp,
  verifyRegistrationOtp,
} from "@/lib/auth";
import { toast } from "sonner";

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pendingGoogle = getPendingGoogleProfile();

  const [step, setStep] = useState<"details" | "otp">("details");
  const [firstname, setFirstname] = useState(
    pendingGoogle?.firstname || searchParams.get("firstname") || ""
  );
  const [lastname, setLastname] = useState(
    pendingGoogle?.lastname || searchParams.get("lastname") || ""
  );
  const [email, setEmail] = useState(
    pendingGoogle?.email || searchParams.get("email") || ""
  );
  const [year, setYear] = useState<string>("1");
  const [semester, setSemester] = useState<string>("1");
  const [batch, setBatch] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isGoogleLockedEmail = Boolean(pendingGoogle?.email);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    if (!firstname.trim() || !lastname.trim()) {
      setErrorMsg("Please enter both your first name and last name.");
      return;
    }
    if (!isAllowedCampusEmail(email)) {
      setErrorMsg(`Only @${ALLOWED_CAMPUS_DOMAIN} email addresses are permitted.`);
      return;
    }
    if (!batch.trim()) {
      setErrorMsg("Please enter your batch (e.g., CSE-A, ECE-B).");
      return;
    }

    setLoading(true);
    try {
      const result = await sendRegistrationOtp(email, firstname);
      if (result.devOtp) {
        setDevOtpHint(result.devOtp);
      } else {
        setDevOtpHint(null);
      }
      setCooldown(30);
      setStep("otp");
      toast.success(`Verification OTP sent to ${email.trim().toLowerCase()}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to send verification OTP.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      verifyRegistrationOtp(email, otp);

      const user = await completeStudentRegistration({
        email,
        firstname,
        lastname,
        year: Number(year),
        semester: Number(semester),
        batch,
        avatarUrl: pendingGoogle?.avatarUrl,
      });

      toast.success(`Registration complete! Welcome, ${user.name}`);
      navigate("/student/dashboard", { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Verification failed.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF5F4]/50 text-[#1B2F3A] flex flex-col">
      <header className="bg-white border-b border-[#D4E4E1] px-4 md:px-12 h-20 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-9 h-9 rounded-2xl bg-teal-700 text-white flex items-center justify-center shadow-sm shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <span className="font-heading font-bold text-sm md:text-lg text-[#1B2F3A] block">
              Campus Psychology Platform
            </span>
            <span className="text-[11px] md:text-xs text-slate-500 block">
              TKMCE Student Registration
            </span>
          </div>
        </button>
        <EmergencyHeader />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 md:p-8">
        <Card className="w-full max-w-lg rounded-3xl border-[#D4E4E1] bg-white shadow-sm">
          <CardHeader className="space-y-2 pb-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF5F4] text-teal-800 text-xs font-semibold">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Step {step === "details" ? "1 of 2" : "2 of 2"}</span>
              </span>
              {pendingGoogle?.avatarUrl && (
                <img
                  src={pendingGoogle.avatarUrl}
                  alt={firstname}
                  className="w-9 h-9 rounded-full border border-[#D4E4E1] object-cover"
                />
              )}
            </div>
            <CardTitle className="font-heading text-2xl text-[#1B2F3A]">
              {step === "details"
                ? "Complete Your Student Profile"
                : "Verify Your Campus Email"}
            </CardTitle>
            <CardDescription className="text-slate-600 text-sm">
              {step === "details"
                ? "First-time login requires your academic details and @tkmce.ac.in OTP verification."
                : `Enter the 6-digit verification code sent to ${email.trim().toLowerCase()}.`}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                {errorMsg}
              </div>
            )}

            {step === "details" ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-firstname" className="text-xs font-semibold text-slate-700">
                      First Name
                    </Label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <Input
                        id="reg-firstname"
                        required
                        placeholder="e.g. Arun"
                        value={firstname}
                        onChange={(e) => setFirstname(e.target.value)}
                        className="pl-9 bg-slate-50 border-[#D4E4E1] rounded-xl text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-lastname" className="text-xs font-semibold text-slate-700">
                      Last Name
                    </Label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <Input
                        id="reg-lastname"
                        required
                        placeholder="e.g. Nair"
                        value={lastname}
                        onChange={(e) => setLastname(e.target.value)}
                        className="pl-9 bg-slate-50 border-[#D4E4E1] rounded-xl text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-email" className="text-xs font-semibold text-slate-700">
                    TKMCE Email ID (@{ALLOWED_CAMPUS_DOMAIN})
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                    <Input
                      id="reg-email"
                      type="email"
                      required
                      readOnly={isGoogleLockedEmail}
                      placeholder={`username@${ALLOWED_CAMPUS_DOMAIN}`}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`pl-9 border-[#D4E4E1] rounded-xl text-sm ${
                        isGoogleLockedEmail ? "bg-slate-100 text-slate-600 cursor-not-allowed" : "bg-slate-50"
                      }`}
                    />
                  </div>
                  {isGoogleLockedEmail && (
                    <p className="text-[11px] text-teal-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Pre-filled from your Google account</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">Year</Label>
                    <Select value={year} onValueChange={setYear}>
                      <SelectTrigger className="bg-slate-50 border-[#D4E4E1] rounded-xl text-sm">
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
                      <SelectTrigger className="bg-slate-50 border-[#D4E4E1] rounded-xl text-sm">
                        <SelectValue placeholder="Sem" />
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

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-batch" className="text-xs font-semibold text-slate-700">
                      Batch
                    </Label>
                    <Input
                      id="reg-batch"
                      required
                      placeholder="e.g. CSE-A"
                      value={batch}
                      onChange={(e) => setBatch(e.target.value)}
                      className="bg-slate-50 border-[#D4E4E1] rounded-xl text-sm"
                    />
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate("/")}
                    className="border-[#D4E4E1] rounded-xl text-xs gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-semibold px-5 gap-2"
                  >
                    <span>{loading ? "Sending OTP..." : "Send Verification OTP"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyAndRegister} className="space-y-5">
                {devOtpHint && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <strong>Demo Mode OTP:</strong> Use code{" "}
                    <span className="font-mono font-bold tracking-wider">{devOtpHint}</span>{" "}
                    (no Resend API key configured in this environment).
                  </div>
                )}

                <div className="flex flex-col items-center space-y-3 py-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#EEF5F4] text-teal-700 flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <Label className="text-xs font-semibold text-slate-700">
                    Enter 6-Digit Verification Code
                  </Label>
                  <InputOTP
                    maxLength={6}
                    value={otp}
                    onChange={(value) => setOtp(value)}
                  >
                    <InputOTPGroup>
                      <InputOTPSlot index={0} className="rounded-l-xl border-[#D4E4E1]" />
                      <InputOTPSlot index={1} className="border-[#D4E4E1]" />
                      <InputOTPSlot index={2} className="border-[#D4E4E1]" />
                      <InputOTPSlot index={3} className="border-[#D4E4E1]" />
                      <InputOTPSlot index={4} className="border-[#D4E4E1]" />
                      <InputOTPSlot index={5} className="rounded-r-xl border-[#D4E4E1]" />
                    </InputOTPGroup>
                  </InputOTP>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("details");
                      setOtp("");
                      setErrorMsg(null);
                    }}
                    className="text-slate-600 hover:text-teal-700 font-medium flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Edit Details</span>
                  </button>

                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={() => void handleSendOtp()}
                    className="text-teal-700 hover:text-teal-900 font-semibold flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}</span>
                  </button>
                </div>

                <Button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-sm font-semibold py-2.5"
                >
                  {loading ? "Verifying & Saving..." : "Verify & Complete Registration"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
