import { Link, useNavigate } from "react-router-dom";
import { Calendar, Clock, Phone, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { bookings, slots } from "@/data/sampleData";
import { requestBooking } from "@/lib/api";
import { toast } from "@/components/ui/sonner";
import { useState } from "react";

export default function StudentDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const upcomingBooking = bookings.find(
    (b) => b.status === "approved" || b.status === "requested"
  );
  const recentBookings = bookings.slice(0, 5);

  const handleRequestSlot = async () => {
    setLoading(true);
    try {
      await requestBooking("slot-1", "I would like to book a session");
      toast.success("Slot request submitted");
      navigate("/student/book");
    } catch (error) {
      toast.error("Failed to request slot");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Student Dashboard
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* Welcome */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-heading font-bold text-slate-900 mb-1">
              Welcome back, Arjun
            </h2>
            <p className="text-slate-600">
              Here's what's coming up in your counseling journey
            </p>
          </div>
          <Button
            onClick={handleRequestSlot}
            disabled={loading}
            className="bg-teal-600 hover:bg-teal-700 text-white"
          >
            {loading ? "Requesting..." : "Request a Slot"}
          </Button>
        </div>

        {/* Upcoming Session Card */}
        {upcomingBooking && (
          <Card className="border-teal-200 bg-teal-50/50">
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                Upcoming Session
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Next scheduled appointment
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-center justify-between py-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {upcomingBooking.counselorName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {upcomingBooking.date} • {upcomingBooking.startTime} - {upcomingBooking.endTime}
                  </p>
                </div>
                <StatusChip status={upcomingBooking.status as any} />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                Total Sessions
              </p>
              <p className="text-2xl font-heading font-bold text-slate-900 mt-1">
                {bookings.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                Completed
              </p>
              <p className="text-2xl font-heading font-bold text-slate-900 mt-1">
                {bookings.filter((b) => b.status === "completed").length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                Pending
              </p>
              <p className="text-2xl font-heading font-bold text-slate-900 mt-1">
                {bookings.filter((b) => b.status === "requested").length}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Recent Bookings */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Recent Bookings
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {recentBookings.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {recentBookings.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-4">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {booking.counselorName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {booking.date} • {booking.startTime}
                      </p>
                    </div>
                    <StatusChip status={booking.status as any} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <p className="text-slate-500 text-sm">No recent bookings</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Available Slots */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Available Slots Today
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
              {slots
                .filter((s) => s.status === "available")
                .slice(0, 6)
                .map((slot) => (
                  <div
                    key={slot.id}
                    className="p-3 border rounded-xl bg-white text-center"
                  >
                    <p className="text-xs text-slate-500 uppercase font-semibold">
                      {slot.date}
                    </p>
                    <p className="text-sm font-medium text-slate-900 mt-1">
                      {slot.startTime} - {slot.endTime}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {slot.counselorName}
                    </p>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

import { cn } from "@/lib/utils";