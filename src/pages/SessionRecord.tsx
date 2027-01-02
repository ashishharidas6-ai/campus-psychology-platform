import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Save, Trash2, Edit3, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/FormField";
import { EmptyState } from "@/components/EmptyState";
import {
  listBookingsFor,
  listSessionRecords,
  saveSessionRecord,
  softDeleteSessionRecord,
} from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import { formatISTDate, formatISTDateTime, formatISTTime } from "@/lib/time";
import type { Booking, SessionRecordItem } from "@/data/sampleData";
import { toast } from "sonner";

export default function SessionRecord() {
  const user = getCurrentUser();
  const [searchParams] = useSearchParams();
  const initialBookingId = searchParams.get("bookingId") || "";

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [records, setRecords] = useState<SessionRecordItem[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState(initialBookingId);
  const [studentRef, setStudentRef] = useState("");
  const [notes, setNotes] = useState("");
  const [actionPlan, setActionPlan] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user.id) return;
    try {
      const [bookingsData, recordsData] = await Promise.all([
        listBookingsFor(user.id),
        listSessionRecords(user.id),
      ]);
      const eligible = bookingsData.filter(
        (b) => b.status === "approved" || b.status === "completed"
      );
      setBookings(eligible);
      setRecords(recordsData);

      setSelectedBookingId((prev) => {
        if (prev && eligible.some((b) => b.id === prev)) return prev;
        return eligible[0]?.id ?? "";
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load session records");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore((cols) => {
      if (cols.includes("session_records") || cols.includes("bookings")) {
        loadData();
      }
    });
  }, [loadData]);

  // Follow the bookingId in the URL when it changes while this page is open
  useEffect(() => {
    if (initialBookingId) setSelectedBookingId(initialBookingId);
  }, [initialBookingId]);

  // Populate form when selected booking changes
  useEffect(() => {
    if (!selectedBookingId) return;
    const existing = records.find((r) => r.bookingId === selectedBookingId);
    const booking = bookings.find((b) => b.id === selectedBookingId);
    if (existing) {
      setStudentRef(existing.studentRef);
      setNotes(existing.notes);
      setActionPlan(existing.actionPlan);
      setFollowUpDate(existing.followUpDate || "");
    } else if (booking) {
      setStudentRef(booking.studentName);
      setNotes("");
      setActionPlan("");
      setFollowUpDate("");
    }
  }, [selectedBookingId, records, bookings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.id || !selectedBookingId) {
      toast.error("Please select an appointment");
      return;
    }
    if (!notes.trim()) {
      toast.error("Please enter session notes");
      return;
    }

    setSaving(true);
    try {
      await saveSessionRecord(user.id, selectedBookingId, {
        studentRef,
        notes,
        actionPlan,
        followUpDate: followUpDate || undefined,
      });
      toast.success("Session record saved and booking marked completed");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save session record");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (recordId: string) => {
    if (!user.id) return;
    try {
      await softDeleteSessionRecord(user.id, recordId);
      toast.success("Session record removed");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove record");
    }
  };

  const handleEditFromHistory = (rec: SessionRecordItem) => {
    setSelectedBookingId(rec.bookingId);
    setStudentRef(rec.studentRef);
    setNotes(rec.notes);
    setActionPlan(rec.actionPlan);
    setFollowUpDate(rec.followUpDate || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Session Records & Notes
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Saving a session record automatically marks the linked booking as completed (sample data only).
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Session Notes Entry
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            One session record per approved or completed booking.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading appointments...</p>
          ) : bookings.length === 0 ? (
            <EmptyState
              title="No approved bookings"
              description="Approve a student booking request first to record session notes."
            />
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Linked Appointment" id="booking-select" required>
                  <select
                    id="booking-select"
                    value={selectedBookingId}
                    onChange={(e) => setSelectedBookingId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#D4E4E1] bg-white text-sm text-[#1B2F3A]"
                  >
                    {bookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.studentName} — {formatISTDate(b.startsAt)} ({formatISTTime(b.startsAt)} IST) [{b.status}]
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Sample Student Reference" id="student-ref" required>
                  <Input
                    id="student-ref"
                    value={studentRef}
                    onChange={(e) => setStudentRef(e.target.value)}
                    placeholder="e.g., Student Sample A"
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>
              </div>

              <FormField label="Session Notes & Observations" id="notes" required>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter sample observations and coping strategies..."
                  className="h-28 bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Agreed Action Plan" id="action-plan">
                  <Textarea
                    id="action-plan"
                    value={actionPlan}
                    onChange={(e) => setActionPlan(e.target.value)}
                    placeholder="Enter follow-up steps or exercises..."
                    className="h-24 bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>
                <FormField label="Follow-up Date (Optional)" id="follow-up-date">
                  <Input
                    id="follow-up-date"
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="bg-white border-[#D4E4E1] rounded-xl"
                  />
                </FormField>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {saving ? "Saving..." : "Save Record"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Counselor History List */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            My Session Record History ({records.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Your non-deleted session records
          </CardDescription>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No session records yet"
              description="Saved session records will appear here."
            />
          ) : (
            <div className="divide-y divide-[#D4E4E1]">
              {records.map((rec) => (
                <div
                  key={rec.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-sm text-[#1B2F3A]">
                      {rec.studentRef}
                    </p>
                    <p className="text-xs text-slate-600">
                      Updated {formatISTDateTime(rec.updatedAt)}
                      {rec.followUpDate ? ` • Follow-up: ${rec.followUpDate}` : ""}
                    </p>
                    <p className="text-xs text-slate-700 line-clamp-2">{rec.notes}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEditFromHistory(rec)}
                      className="border-[#D4E4E1] rounded-lg text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5 mr-1 text-teal-700" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(rec.id)}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
