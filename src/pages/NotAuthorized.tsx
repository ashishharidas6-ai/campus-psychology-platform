import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth";

export default function NotAuthorized() {
  const user = getSession();
  const homeHref = user
    ? user.role === "student"
      ? "/student/dashboard"
      : user.role === "counselor"
      ? "/counselor/dashboard"
      : "/admin"
    : "/";

  return (
    <div className="min-h-screen bg-[#EEF5F4]/40 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#D4E4E1] rounded-3xl p-8 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-heading font-bold text-[#1B2F3A]">Not Authorized</h1>
        <p className="text-sm text-slate-600">
          Your current account role does not have permission to access this page.
        </p>
        <Button asChild className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl">
          <Link to={homeHref}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Return to Portal
          </Link>
        </Button>
      </div>
    </div>
  );
}
