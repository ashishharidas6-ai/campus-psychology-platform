import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, MessageCircle, Clock, User, Plus, ArrowRight, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { EmptyState } from "@/components/EmptyState";
import { cancelBooking, listBookingsFor, listResources } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import { formatISTDate, formatISTTime } from "@/lib/time";
import type { Booking, Resource } from "@/data/sampleData";
import { toast } from "sonner";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function formatDeclineReason(reason?: string): string {
  switch (reason) {
    case "slot_taken":
      return "Slot was assigned to another student";
    case "expired":
      return "Request expired after slot start time";
    case "slot_closed":
      return "Counselor closed this slot";
    default:
      return "Declined by counselor";
  }
}

export default function StudentDashboard() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [studentBookings, setStudentBookings] = useState<Booking[]>([]);
  const [featuredResource, setFeaturedResource] = useState<Resource | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user.id) return;
    try {
      const [bookingsData, resourcesData] = await Promise.all([
        listBookingsFor(user.id),
        listResources(user.id),
      ]);
      setStudentBookings(bookingsData);
      setFeaturedResource(resourcesData[0] ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore((cols) => {
      if (cols.includes("bookings") || cols.includes("resources")) loadData();
    });
  }, [loadData]);

  const handleCancel = async (bookingId: string) => {
    if (!user.id || busyId) return;
    setBusyId(bookingId);
    try {
      await cancelBooking(user.id, bookingId);
      toast.success("Booking cancelled");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel booking");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-teal-800 text-white p-6 md:p-8 rounded-3xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-heading font-bold">
            Welcome back, {user.name}
          </h1>
          <p className="text-teal-100 text-sm max-w-xl">
            Your mental health matters. Book a session with a campus psychologist or explore our confidential wellness library.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link to="/student/book">
            <Button className="bg-white text-teal-900 hover:bg-teal-50 rounded-xl font-semibold gap-2 shadow-sm">
              <Plus className="w-4 h-4" />
              <span>Book New Slot</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Grid Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-lg font-heading text-[#1B2F3A]">
                My Sessions & Requests
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Your counseling appointments and request statuses in IST
              </CardDescription>
            </div>
            <Link to="/student/book">
              <Button variant="ghost" size="sm" className="text-teal-700 hover:text-teal-800 font-medium">
                Book More &rarr;
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Loading sessions...</p>
            ) : studentBookings.length > 0 ? (
              <div className="space-y-4">
                {studentBookings.map((session) => {
                  const isApproved = session.status === "approved";
                  const isRequested = session.status === "requested";
                  const canCancelApproved =
                    isApproved &&
                    new Date(session.startsAt).getTime() - Date.now() >= TWO_HOURS_MS;
                  const canCancel = isRequested || canCancelApproved;

                  return (
                    <div
                      key={session.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-[#D4E4E1] bg-[#EEF5F4]/40"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <User className="w-4 h-4 text-teal-700" />
                          <span className="font-semibold text-[#1B2F3A]">
                            {session.counselorName}
                          </span>
                          <StatusChip status={session.status} />
                        </div>
                        <div className="flex items-center gap-4 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-teal-700" />
                            {formatISTDate(session.startsAt)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-teal-700" />
                            {formatISTTime(session.startsAt)} – {formatISTTime(session.endsAt)} IST
                          </span>
                        </div>
                        {session.status === "declined" && (
                          <p className="text-xs text-rose-700 font-medium mt-1">
                            Reason: {formatDeclineReason(session.declineReason)}
                          </p>
                        )}
                        {session.requestNote && (
                          <p className="text-xs text-slate-600 italic mt-1">
                            "{session.requestNote}"
                          </p>
                        )}
                        {isApproved && !canCancelApproved && (
                          <p className="text-[11px] text-amber-800 mt-1">
                            Cancellation unavailable within 2 hours of start time.
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {(session.status === "approved" || session.status === "completed") && (
                          <Link to="/student/messages">
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-[#D4E4E1] text-[#1B2F3A] rounded-xl text-xs"
                            >
                              <MessageCircle className="w-3.5 h-3.5 mr-1 text-teal-700" />
                              Message
                            </Button>
                          </Link>
                        )}
                        {canCancel && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === session.id}
                            onClick={() => handleCancel(session.id)}
                            className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl text-xs"
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={Calendar}
                title="No sessions yet"
                description="You have no active or requested counseling sessions."
                actionLabel="Book a Slot"
                onAction={() => navigate("/student/book")}
              />
            )}
          </CardContent>
        </Card>

        {/* Quick Resources Spotlight */}
        <Card className="rounded-2xl border-[#D4E4E1] shadow-sm flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="text-lg font-heading text-[#1B2F3A]">
              Featured Wellness Guide
            </CardTitle>
            <CardDescription className="text-slate-600 text-sm">
              Clinically reviewed self-care advice
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {featuredResource ? (
              <>
                <div className="p-4 rounded-xl bg-[#EEF5F4] border border-[#D4E4E1] space-y-2">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-teal-800 border border-teal-200">
                    {featuredResource.category}
                  </span>
                  <p className="font-heading font-semibold text-[#1B2F3A] text-base">
                    {featuredResource.title}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {featuredResource.summary}
                  </p>
                </div>
                <Link to={`/student/resources/${featuredResource.id}`}>
                  <Button
                    variant="outline"
                    className="w-full border-[#D4E4E1] text-[#1B2F3A] hover:bg-[#EEF5F4] rounded-xl gap-2 font-medium"
                  >
                    <span>Read Guide</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </>
            ) : (
              <p className="text-xs text-slate-500">No published resources available.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
