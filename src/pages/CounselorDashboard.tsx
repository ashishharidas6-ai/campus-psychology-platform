import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Check, X, Calendar, Clock, User, FileText, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { EmptyState } from "@/components/EmptyState";
import {
  approveBooking,
  cancelBooking,
  declineBooking,
  listBookingsFor,
  listPendingBySlot,
  type PendingSlotGroup,
} from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import { formatISTDate, formatISTTime } from "@/lib/time";
import type { Booking } from "@/data/sampleData";
import { toast } from "sonner";

export default function CounselorDashboard() {
  const user = getCurrentUser();
  const [pendingGroups, setPendingGroups] = useState<PendingSlotGroup[]>([]);
  const [bookingsList, setBookingsList] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user.id) return;
    try {
      const [groups, bookings] = await Promise.all([
        listPendingBySlot(user.id),
        listBookingsFor(user.id),
      ]);
      setPendingGroups(groups);
      setBookingsList(bookings);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore((cols) => {
      if (cols.includes("bookings") || cols.includes("slots")) loadData();
    });
  }, [loadData]);

  const approvedSessions = bookingsList.filter((b) => b.status === "approved");
  const totalPendingCount = pendingGroups.reduce((sum, g) => sum + g.requests.length, 0);

  const handleApprove = async (bookingId: string) => {
    if (!user.id || busyId) return;
    setBusyId(bookingId);
    try {
      await approveBooking(user.id, bookingId);
      toast.success("Slot booked and competing requests declined");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve booking");
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (bookingId: string) => {
    if (!user.id || busyId) return;
    setBusyId(bookingId);
    try {
      await declineBooking(user.id, bookingId);
      toast.success("Booking request declined");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to decline booking");
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelApproved = async (bookingId: string) => {
    if (!user.id || busyId) return;
    setBusyId(bookingId);
    try {
      await cancelBooking(user.id, bookingId);
      toast.success("Appointment cancelled and slot reopened");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel booking");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Counselor Portal — {user.name}
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Review student session requests grouped by slot and manage your confirmed schedule.
        </p>
      </div>

      {/* Pending Requests Grouped by Slot */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Pending Session Requests ({totalPendingCount})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Approving one student automatically books the slot and declines competing requests.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading requests...</p>
          ) : pendingGroups.length > 0 ? (
            <div className="space-y-6">
              {pendingGroups.map(({ slot, requests }) => (
                <div
                  key={slot.id}
                  className="rounded-2xl border border-[#D4E4E1] bg-[#EEF5F4]/30 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4E4E1]">
                    <div className="flex items-center gap-4 text-sm font-semibold text-[#1B2F3A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-teal-700" />
                        {formatISTDate(slot.startsAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-teal-700" />
                        {formatISTTime(slot.startsAt)} – {formatISTTime(slot.endsAt)} IST
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      <Users className="w-3.5 h-3.5" />
                      {requests.length} student{requests.length === 1 ? "" : "s"} requesting
                    </span>
                  </div>

                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 rounded-xl border border-[#D4E4E1] bg-white"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-teal-700" />
                            <span className="font-semibold text-[#1B2F3A] text-sm">
                              {req.studentName}
                            </span>
                            <StatusChip status={req.status} />
                          </div>
                          {req.requestNote && (
                            <p className="text-xs text-slate-700 italic bg-slate-50 p-2 rounded-lg border border-slate-200">
                              "{req.requestNote}"
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            disabled={busyId === req.id}
                            onClick={() => handleApprove(req.id)}
                            className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === req.id}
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
            Approved Sessions ({approvedSessions.length})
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
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-[#1B2F3A] text-sm">
                        {session.studentName}
                      </p>
                      <StatusChip status={session.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {formatISTDate(session.startsAt)} • {formatISTTime(session.startsAt)} –{" "}
                      {formatISTTime(session.endsAt)} IST
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      className="border-[#D4E4E1] text-[#1B2F3A] rounded-lg text-xs"
                    >
                      <Link to={`/counselor/session?bookingId=${session.id}`}>
                        <FileText className="w-3.5 h-3.5 mr-1 text-teal-700" />
                        Session Record
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === session.id}
                      onClick={() => handleCancelApproved(session.id)}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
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
