import { useState } from "react";
import { Check, X, Calendar, Clock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { EmptyState } from "@/components/EmptyState";
import { bookings } from "@/data/sampleData";
import { approveBooking, declineBooking } from "@/lib/api";
import { toast } from "sonner";
import { getCurrentUser } from "@/lib/auth";

export default function CounselorDashboard() {
  const user = getCurrentUser();
  const [requestsList, setRequestsList] = useState(bookings);

  const pendingRequests = requestsList.filter((b) => b.status === "requested");
  const approvedSessions = requestsList.filter((b) => b.status === "approved");

  const handleApprove = async (id: string) => {
    try {
      await approveBooking(id);
      setRequestsList((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: "approved" as const } : b))
      );
      toast.success("Booking request approved");
    } catch {
      toast.error("Failed to approve booking");
    }
  };

  const handleDecline = async (id: string) => {
    try {
      await declineBooking(id);
      setRequestsList((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: "declined" as const } : b))
      );
      toast.success("Booking request declined");
    } catch {
      toast.error("Failed to decline booking");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Counselor Portal — {user.name}
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Review student session requests and manage your schedule.
        </p>
      </div>

      {/* Pending Requests */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Pending Session Requests ({pendingRequests.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Approve or decline student booking requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingRequests.length > 0 ? (
            <div className="space-y-4">
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-[#D4E4E1] bg-[#EEF5F4]/40"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-teal-700" />
                      <span className="font-semibold text-[#1B2F3A]">{req.studentName}</span>
                      <StatusChip status={req.status} />
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-teal-700" />
                        {req.date}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-teal-700" />
                        {req.startTime} – {req.endTime} IST
                      </span>
                    </div>
                    {req.note && (
                      <p className="text-xs text-slate-700 italic mt-1 bg-white p-2 rounded-lg border border-[#D4E4E1]">
                        "{req.note}"
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() => handleApprove(req.id)}
                      className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
                    >
                      <Check className="w-4 h-4 mr-1" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDecline(req.id)}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No pending requests"
              description="All student booking requests have been processed."
            />
          )}
        </CardContent>
      </Card>

      {/* Approved Sessions */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Approved Sessions
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Confirmed sessions on your calendar
          </CardDescription>
        </CardHeader>
        <CardContent>
          {approvedSessions.length > 0 ? (
            <div className="divide-y divide-[#D4E4E1]">
              {approvedSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold text-[#1B2F3A] text-sm">
                      {session.studentName}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {session.date} • {session.startTime} – {session.endTime} IST
                    </p>
                  </div>
                  <StatusChip status={session.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No approved sessions"
              description="Approved appointments will appear here."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
