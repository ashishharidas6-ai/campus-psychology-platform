import { Link } from "react-router-dom";
import { User, GraduationCap, MessageCircle, ShieldAlert, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmergencyHeader } from "@/components/EmergencyHeader";

const roles = [
  {
    role: "student",
    label: "Student",
    description: "Book sessions, message counselors, access resources",
    icon: User,
    color: "bg-teal-50 text-teal-700 border-teal-200",
  },
  {
    role: "counselor",
    label: "Counselor",
    description: "Manage availability, review session records, upload documents",
    icon: GraduationCap,
    color: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    role: "admin",
    label: "Admin",
    description: "Manage users, on-duty roster, and platform settings",
    icon: ShieldAlert,
    color: "bg-slate-50 text-slate-700 border-slate-200",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top emergency banner */}
      <div className="bg-teal-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center gap-2">
        <Phone className="w-4 h-4" />
        <span>Emergency: +91-98765-43200 (24/7 Campus Security)</span>
      </div>

      <main className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="max-w-2xl text-center">
          <h1 className="text-4xl md:text-5xl font-heading font-bold text-slate-900 mb-6 tracking-tight">
            Campus Psychology Consultation
          </h1>
          <p className="text-lg text-slate-600 mb-10 leading-relaxed">
            Support for your mental wellbeing. Book sessions, talk to counselors,
            and access resources — all in one place.
          </p>

          <div className="grid md:grid-cols-3 gap-4 mb-10">
            {roles.map((r) => (
              <Link
                key={r.role}
                to={`/?role=${r.role}`}
                className={cn(
                  "flex flex-col items-center justify-center p-6 rounded-2xl border transition-all hover:border-teal-600 hover:shadow-md",
                  r.color
                )}
              >
                <r.icon className="w-8 h-8 mb-3" />
                <span className="font-semibold text-slate-900">{r.label}</span>
                <span className="text-xs text-slate-500 mt-1 text-center">
                  {r.description}
                </span>
              </Link>
            ))}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-heading font-semibold text-slate-900 mb-2">
              Not an emergency?
            </h3>
            <p className="text-slate-600 text-sm mb-4">
              For non-emergency support, use the chat feature after signing in.
              Counselors typically respond within 24 hours.
            </p>
            <Button variant="outline" asChild>
              <Link to="/emergency">View Emergency Resources</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

import { cn } from "@/lib/utils";