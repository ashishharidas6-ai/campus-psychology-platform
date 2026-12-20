import { useState, useEffect, useCallback } from "react";
import { Phone, ShieldAlert, ArrowLeft, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBanner } from "@/components/DemoBanner";
import { emergencyContacts, type RosterEntry } from "@/data/sampleData";
import { listRoster } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";

export default function EmergencyHelp() {
  const [onDutyCounselors, setOnDutyCounselors] = useState<RosterEntry[]>([]);
  const user = getSession();

  const getDashboardPath = () => {
    if (!user) return "/";
    if (user.role === "student") return "/student/dashboard";
    if (user.role === "counselor") return "/counselor/dashboard";
    if (user.role === "admin") return "/admin";
    return "/";
  };

  const loadRoster = useCallback(async () => {
    const entries = await listRoster();
    setOnDutyCounselors(entries.filter((e) => e.onDuty));
  }, []);

  useEffect(() => {
    loadRoster();
    return subscribeToStore((cols) => {
      if (cols.includes("roster")) loadRoster();
    });
  }, [loadRoster]);

  return (
    <div className="min-h-screen bg-[#EEF5F4]/40 flex flex-col">
      <DemoBanner />
      <div className="py-8 px-4 md:px-8 flex-1">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <Link
              to={getDashboardPath()}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#1B2F3A] hover:text-teal-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{user ? `Back to ${user.role === "admin" ? "Admin Console" : "Dashboard"}` : "Back to Home"}</span>
            </Link>
            <div className="flex items-center gap-2 text-rose-600 font-semibold text-xs bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
              <ShieldAlert className="w-4 h-4" />
              <span>Urgent Crisis Support</span>
            </div>
          </div>

          <div className="bg-rose-900 text-white p-6 md:p-8 rounded-3xl shadow-lg space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white shrink-0">
                <Phone className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-heading font-bold">Emergency Crisis Helplines</h1>
                <p className="text-rose-100 text-sm">
                  If you are in immediate physical danger or having thoughts of self-harm, please reach out to emergency services immediately.
                </p>
              </div>
            </div>
          </div>

          {/* Live On-Duty Counselors from Admin Roster */}
          <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                On-Duty Campus Counselors
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Live roster managed by Campus Psychology Consultation Platform administration
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {onDutyCounselors.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No counselors currently marked on-duty. Please use the 24/7 helplines below.
                </p>
              ) : (
                onDutyCounselors.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-teal-200 bg-teal-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <UserCheck className="w-5 h-5 text-teal-700 shrink-0" />
                      <div>
                        <p className="font-semibold text-[#1B2F3A]">{c.name}</p>
                        <p className="text-xs text-slate-600">{c.phone}</p>
                      </div>
                    </div>
                    <Button
                      asChild
                      size="sm"
                      className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl"
                    >
                      <a href={`tel:${c.phone.replace(/\s+/g, "")}`}>Call On-Duty Counselor</a>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                Verified Helplines & Contacts
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Available 24/7 for campus students and staff
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {emergencyContacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-[#D4E4E1] bg-white shadow-sm"
                >
                  <div className="space-y-1">
                    <span className="font-semibold text-[#1B2F3A] text-base block">
                      {contact.name}
                    </span>
                    <p className="text-xs text-slate-600">{contact.description}</p>
                    <p className="text-xs font-medium text-teal-700">{contact.available}</p>
                  </div>
                  <Button
                    asChild
                    className="bg-rose-700 hover:bg-rose-800 text-white rounded-xl shrink-0"
                  >
                    <a href={`tel:${contact.phone.replace(/\s+/g, "")}`}>
                      <Phone className="w-4 h-4 mr-2" />
                      {contact.phone}
                    </a>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
