import { useState, useEffect, useCallback } from "react";
import { Phone, ShieldAlert, ArrowLeft, UserCheck, Mail, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { emergencyContacts, type RosterEntry } from "@/data/sampleData";
import { listRoster } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";

export default function EmergencyHelp() {
  const [counselors, setCounselors] = useState<RosterEntry[]>([]);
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
    const sorted = [...entries].sort((a, b) => Number(b.onDuty) - Number(a.onDuty));
    setCounselors(sorted);
  }, []);

  useEffect(() => {
    loadRoster();
    return subscribeToStore((cols) => {
      if (cols.includes("roster") || cols.includes("users")) loadRoster();
    });
  }, [loadRoster]);

  return (
    <div className="min-h-screen bg-[#EEF5F4]/40 flex flex-col">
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

          {/* All Counselors Added by Admin */}
          <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                Campus Counselors ({counselors.length})
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                All counselors added by administration with their contact numbers and details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {counselors.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-[#D4E4E1] bg-slate-50/70 text-center space-y-1">
                  <p className="text-sm font-medium text-[#1B2F3A]">
                    No counselors added yet
                  </p>
                  <p className="text-xs text-slate-500">
                    Counselors added by the admin will automatically appear here with their phone numbers and details.
                  </p>
                </div>
              ) : (
                counselors.map((c) => (
                  <div
                    key={c.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border ${
                      c.onDuty
                        ? "border-teal-200 bg-teal-50/40"
                        : "border-[#D4E4E1] bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <UserCheck
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          c.onDuty ? "text-teal-700" : "text-slate-400"
                        }`}
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#1B2F3A]">{c.name}</p>
                          <Badge
                            variant="outline"
                            className={
                              c.onDuty
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px]"
                                : "bg-slate-100 text-slate-600 border-slate-200 text-[10px]"
                            }
                          >
                            {c.onDuty ? "On Duty" : "Off Duty"}
                          </Badge>
                        </div>
                        {c.department && (
                          <p className="text-xs text-slate-600 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{c.department}</span>
                          </p>
                        )}
                        {c.email && (
                          <p className="text-xs text-slate-600 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{c.email}</span>
                          </p>
                        )}
                        <p className="text-xs text-slate-700 font-medium flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                          <span>{c.phone || "No phone number provided"}</span>
                        </p>
                      </div>
                    </div>
                    {c.phone && (
                      <Button
                        asChild
                        size="sm"
                        className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl shrink-0"
                      >
                        <a href={`tel:${c.phone.replace(/\s+/g, "")}`}>
                          <Phone className="w-3.5 h-3.5 mr-1.5" />
                          Call Counselor
                        </a>
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Emergency Helplines Placeholder */}
          <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                Emergency Helplines & Contacts
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                24/7 crisis support and emergency phone numbers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {emergencyContacts.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-[#D4E4E1] bg-slate-50/70 text-center space-y-1">
                  <p className="text-sm font-medium text-[#1B2F3A]">
                    Emergency helpline numbers placeholder
                  </p>
                  <p className="text-xs text-slate-500">
                    Add verified campus security and 24/7 crisis helpline numbers here when ready.
                  </p>
                </div>
              ) : (
                emergencyContacts.map((contact) => (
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
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
