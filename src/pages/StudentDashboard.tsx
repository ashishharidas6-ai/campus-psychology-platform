import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Calendar, MessageCircle, BookOpen, Clock, User, Plus, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { EmptyState } from "@/components/EmptyState";
import { bookings, resources, type Booking } from "@/data/sampleData";
import { getBookings } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export default function StudentDashboard() {
  const user = getCurrentUser();
  const [studentBookings, setStudentBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBookings().then((data) => {
      setStudentBookings(data.filter((b) => b.studentId === user.id || b.studentId === "user-1"));
      setLoading(false);
    });
  }, [user.id]);

  const upcomingSessions = studentBookings.filter(
    (b) => b.status === "approved" || b.status === "requested"
  );

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-teal-800 to-[#1B2F3A] text-white p-6 md:p-8 rounded-3xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-heading font-bold">
            Welcome back, {user.name}
          </h1>
          <p className="text-teal-100 text-sm max-w-xl">
            Your mental health matters. Book a session with a licensed campus psychologist or explore our confidential wellness library.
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
                Upcoming & Requested Sessions
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                Your scheduled counseling appointments in IST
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
            ) : upcomingSessions.length > 0 ? (
              <div className="space-y-4">
                {upcomingSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-[#D4E4E1] bg-[#EEF5F4]/40"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-teal-700" />
                        <span className="font-semibold text-[#1B2F3A]">{session.counselorName}</span>
                        <StatusChip status={session.status} />
                      </div>
                      <div className="flex items-center gap-4 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-teal-700" />
                          {session.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-teal-700" />
                          {session.startTime} – {session.endTime} IST
                        </span>
                      </div>
                      {session.note && (
                        <p className="text-xs text-slate-600 italic mt-1">"{session.note}"</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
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
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Calendar}
                title="No upcoming sessions"
                description="You have no active or requested counseling sessions."
                actionLabel="Book a Slot"
                onAction={() => window.location.assign("/student/book")}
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
            <div className="p-4 rounded-xl bg-[#EEF5F4] border border-[#D4E4E1] space-y-2">
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-teal-800 border border-teal-200">
                {resources[0].category}
              </span>
              <p className="font-heading font-semibold text-[#1B2F3A] text-base">
                {resources[0].title}
              </p>
              <p className="text-xs text-slate-600 line-clamp-2">
                {resources[0].summary}
              </p>
            </div>
            <Link to={`/student/resources/${resources[0].id}`}>
              <Button
                variant="outline"
                className="w-full border-[#D4E4E1] text-[#1B2F3A] hover:bg-[#EEF5F4] rounded-xl gap-2 font-medium"
              >
                <span>Read Guide</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
