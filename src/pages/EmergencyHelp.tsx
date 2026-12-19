import { Link, useNavigate } from "react-router-dom";
import { Phone, AlertCircle, Mail, ShieldAlert, Clock, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { emergencyContacts } from "@/data/sampleData";
import { getEmergencyContacts } from "@/lib/api";
import { useState, useEffect } from "react";

export default function EmergencyHelp() {
  const [contacts, setContacts] = useState(emergencyContacts);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    getEmergencyContacts().then((data) => {
      setContacts(data);
      setLoading(false);
    });
  }, []);

  const handleCall = (number: string) => {
    window.location.href = `tel:${number}`;
  };

  const handleWhatsApp = (number: string) => {
    const cleanNumber = number.replace(/\D/g, "");
    window.open(`https://wa.me/${cleanNumber}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/")} size="sm">
          ← Back
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Emergency Help
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {/* Campus Emergency */}
        <Card className="mb-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              Campus Emergency (24/7)
            </CardTitle>
            <div className="flex items-center gap-2 text-teal-600 font-medium">
              <Phone className="w-4 h-4" />
              <span>{contacts.campusEmergency}</span>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-4 pt-4">
              <Button
                onClick={() => handleCall(contacts.campusEmergency)}
                className="w-full flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" />
                Call Now
              </Button>
              <Button
                onClick={() => handleWhatsApp(contacts.campusEmergency)}
                variant="outline"
                className="w-full flex items-center justify-center gap-2"
              >
                <span className="w-4 h-4">📱</span>
                WhatsApp
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* On-Duty Counselor */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              On-Duty Counselor
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Available now for urgent support
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-4 pt-4">
              <div className="w-12 h-12 bg-teal-100 rounded-full flex items-center justify-center text-teal-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-slate-900">
                  {contacts.onDutyCounselor.name}
                </h3>
                <p className="text-sm text-slate-600">
                  {contacts.onDutyCounselor.available
                    ? "Available now"
                    : "Not available"}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {contacts.onDutyCounselor.email}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleCall(contacts.onDutyCounselor.phone)}
                  size="sm"
                  className="flex items-center gap-2"
                >
                  <Phone className="w-3 h-3" />
                  Call
                </Button>
                <Button
                  onClick={() => handleWhatsApp(contacts.onDutyCounselor.phone)}
                  size="sm"
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <span className="w-3 h-3">📱</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* National Helplines */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              National Helplines
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Some numbers marked VERIFY should be confirmed before relying on them
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3 pt-4">
              {contacts.nationalHelplines.map((helpline) => (
                <div
                  key={helpline.name}
                  className="flex items-center justify-between p-3 rounded-lg border bg-white"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">
                      {helpline.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {helpline.note}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "text-xs font-medium px-2 py-0.5 rounded-full",
                        helpline.verified
                          ? "bg-green-100 text-green-700"
                          : "bg-amber-100 text-amber-700"
                      )}
                    >
                      {helpline.verified ? "VERIFIED" : "VERIFY"}
                    </span>
                    <Button
                      size="sm"
                      onClick={() => handleCall(helpline.number)}
                      className="px-3"
                    >
                      <Phone className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Non-Emergency Chat Notice */}
        <Card className="bg-amber-50 border-amber-100">
          <CardContent className="pt-0">
            <div className="flex items-start gap-3 p-4">
              <Bot className="w-5 h-5 text-amber-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-amber-800 text-sm">
                  Non-Emergency Chat
                </h3>
                <p className="text-amber-700 text-xs mt-1">
                  For non-urgent concerns, use the Messages feature after signing
                  in. Counselors respond within 24 hours. This is not a crisis
                  line.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

import { cn } from "@/lib/utils";