import { useState } from "react";
import { Phone, ShieldAlert, HeartHandshake, CheckCircle2, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { emergencyContacts } from "@/data/sampleData";
import { toast } from "sonner";

export default function EmergencyHelp() {
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <div className="min-h-screen bg-[#EEF5F4]/40 py-8 px-4 md:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#1B2F3A] hover:text-teal-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <div className="flex items-center gap-2 text-rose-600 font-semibold text-xs bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
            <ShieldAlert className="w-4 h-4" />
            <span>Urgent Crisis Support</span>
          </div>
        </div>

        <div className="bg-rose-900 text-white p-6 md:p-8 rounded-3xl shadow-lg space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white shrink-0">
              <Phone className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl font-heading font-bold">Emergency Crisis Helplines</h1>
              <p className="text-rose-100 text-sm">
                If you are in immediate physical danger or having thoughts of self-harm, please reach out to emergency services immediately.
              </p>
            </div>
          </div>
        </div>

        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-heading text-[#1B2F3A]">
              Verified Helplines & Contacts
            </CardTitle>
            <CardDescription className="text-slate-600 text-sm">
              Available 24/7 for Springfield College students and staff
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {emergencyContacts.map((contact) => (
              <div
                key={contact.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-[#D4E4E1] bg-white shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1B2F3A] text-base">{contact.name}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                      {contact.available}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{contact.description}</p>
                </div>
                <a
                  href={`tel:${contact.phone}`}
                  onClick={(e) => {
                    if (!acknowledged) {
                      e.preventDefault();
                      toast.error("Please confirm you understand this is for urgent crisis support before calling.");
                    }
                  }}
                  className="shrink-0"
                >
                  <Button
                    className={`rounded-xl gap-2 font-semibold ${
                      acknowledged
                        ? "bg-rose-600 hover:bg-rose-700 text-white"
                        : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                    }`}
                  >
                    <Phone className="w-4 h-4" />
                    <span>{contact.phone}</span>
                  </Button>
                </a>
              </div>
            ))}

            <div className="pt-4 border-t border-[#D4E4E1] flex items-start gap-3 bg-amber-50/50 p-4 rounded-xl border border-amber-200">
              <input
                type="checkbox"
                id="ack-checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-1 w-4 h-4 rounded text-teal-700 focus:ring-teal-600"
              />
              <label htmlFor="ack-checkbox" className="text-xs text-slate-700 font-medium cursor-pointer">
                I acknowledge that these helplines are intended for genuine urgent crises and mental health support.
              </label>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
