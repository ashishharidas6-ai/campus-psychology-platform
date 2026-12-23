import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Brain, AlertCircle, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { handleGoogleAuthCallback } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function AuthCallback() {
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function processCallback() {
      try {
        const result = await handleGoogleAuthCallback();
        if (!active) return;

        if (result.status === "authenticated" && result.user) {
          toast.success(`Welcome back, ${result.user.name}`);
          if (result.user.role === "counselor") {
            navigate("/counselor/dashboard", { replace: true });
          } else if (result.user.role === "admin") {
            navigate("/admin", { replace: true });
          } else {
            navigate("/student/dashboard", { replace: true });
          }
          return;
        }

        if (result.status === "needs_registration") {
          toast.info("Please complete your first-time student registration.");
          navigate("/register", { replace: true });
        }
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to complete Google sign-in. Please try again.";
        setErrorMsg(msg);
      }
    }

    // Give Supabase a moment to exchange PKCE code/hash if present
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        void processCallback();
      }
    });

    const timer = window.setTimeout(() => {
      void processCallback();
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
      listener.subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#EEF5F4]/60 flex items-center justify-center p-4">
      <Card className="w-full max-w-md rounded-3xl border-[#D4E4E1] bg-white shadow-sm">
        <CardHeader className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center mx-auto shadow-sm">
            {errorMsg ? <AlertCircle className="w-6 h-6" /> : <Brain className="w-6 h-6" />}
          </div>
          <CardTitle className="font-heading text-xl text-[#1B2F3A]">
            {errorMsg ? "Sign-In Restricted" : "Verifying Campus Account"}
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            {errorMsg
              ? "We could not complete your Google sign-in."
              : "Checking your @tkmce.ac.in account and registration status..."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 pb-8">
          {errorMsg ? (
            <>
              <div className="w-full p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium text-center">
                {errorMsg}
              </div>
              <Button
                onClick={() => navigate("/", { replace: true })}
                className="w-full bg-teal-700 hover:bg-teal-800 text-white rounded-xl gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Home</span>
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2.5 text-sm text-teal-800 font-medium py-4">
              <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
              <span>Signing you in...</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
