import { Link, useNavigate } from "react-router-dom";
import { Calendar, Clock, User, Check, AlertCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { bookings } from "@/data/sampleData";
import { approveBooking, declineBooking } from "@/lib/api";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { useState } from "react";

export default function CounselorDashboard() {
  const navigate = useNavigate();
  const [pendingCount, setPendingCount] = useState(0);
  const [declineDialog, setDeclineDialog] = useState<{ id: string; name: string } | null>(null);
  const [declineLoading, setDeclineLoading] = useState(false);

  const todayBookings = bookings.filter(
    (b) => b.status === "approved" || b.status === "completed"
  );
  const pendingBookings = bookings.filter((b) => b.status === "requested");

  useEffectMount(pendingBookings.length);

  function useEffectMount(count: number) {
    setPendingCount(count);
  }

  const handleApprove = async (id: string) => {
    try {
      await approveBooking(id);
      toast.success("Booking approved");
    } catch (error) {
      toast.error("Failed to approve booking");
    }
  };

  const handleDecline = async () => {
    if (!declineDialog) return;
    setDeclineLoading(true);
    try {
      await declineBooking(declineDialog.id);
      toast.success("Booking declined");
      setDeclineDialog(null);
    } catch (error) {
      toast.error("Failed to decline booking");
    } finally {
      setDeclineLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Counselor Dashboard
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* Pending Count Badge */}
        {pendingCount > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-100 rounded-lg">
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-800">
              {pendingCount} pending request{pendingCount > 1 ? "s" : ""}
            </span>
          </div>
        )}

        {/* Today's Schedule */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Today's Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {todayBookings.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {todayBookings.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-4">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {booking.studentName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {booking.date} • {booking.startTime} - {booking.endTime}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip status={booking.status as any} />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/counselor/session/${booking.id}`)}
                      >
                        Open Record
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <p className="text-slate-500 text-sm">No sessions scheduled today</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Pending Requests
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {pendingBookings.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {pendingBookings.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-4">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {booking.studentName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {booking.date} • {booking.startTime} - {booking.endTime}
                      </p>
                      {booking.note && (
                        <p className="text-xs text-slate-400 mt-1 italic">
                          "{booking.note}"
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip status={booking.status as any} />
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          onClick={() => handleApprove(booking.id)}
                          className="bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 text-xs"
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDeclineDialog({ id: booking.id, name: booking.studentName })}
                          className="text-xs px-3 py-1.5"
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <p className="text-slate-500 text-sm">No pending requests</p>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <ConfirmationDialog
        open={declineDialog !== null}
        onOpenChange={(open) => {
          if (!open) setDeclineDialog(null);
        }}
        title="Decline Booking Request"
        description={`Are you sure you want to decline the session request from ${declineDialog?.name}?`}
        confirmLabel="Decline"
        cancelLabel="Cancel"
        onConfirm={handleDecline}
        variant="destructive"
      />
    </div>
  );
}