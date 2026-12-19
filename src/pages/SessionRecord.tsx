import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { User, Clock, FileText, Save, Trash2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Calendar } from "react-day-picker";
import { toast } from "@/components/ui/sonner";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { bookings } from "@/data/sampleData";

export default function SessionRecord() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [notes, setNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState<string>("");
  const [isDeleted, setIsDeleted] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [saving, setSaving] = useState(false);

  const booking = bookings.find((b) => b.id === id);

  if (!booking) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center py-12 px-4">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-slate-500 text-sm">Session record not found</p>
            <Button onClick={() => navigate("/counselor/dashboard")} variant="outline" mt="4">
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      // Stub save
      toast.success("Session record saved");
    } catch (error) {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    setIsDeleted(true);
    setDeleteDialog(false);
    toast.success("Session record marked as deleted");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/counselor/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Session Record
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Student Summary Header */}
        <Card className="border-teal-200 bg-teal-50/50">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-teal-600 rounded-lg flex items-center justify-center text-white">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900">
                  {booking.studentName}
                </h2>
                <p className="text-xs text-slate-500">
                  Session on {booking.date} • {booking.startTime} - {booking.endTime}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-600">
              {booking.note || "No additional notes provided by student."}
            </p>
          </CardHeader>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                Session Notes
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Document key discussion points and outcomes
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter session notes..."
                className="h-64 w-full"
              />
            </CardContent>
          </Card>

          {/* Follow-up */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                Follow-Up
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Schedule next check-in
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 p-4">
              <div className="space-y-4">
                <label className="text-xs font-semibold text-slate-500 uppercase">
                  Follow-up Date
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <div className="flex gap-2">
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                  >
                    {saving ? "Saving..." : "Save Record"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {isDeleted && (
          <Card className="border-slate-200 bg-slate-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 text-slate-500" />
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Record Marked as Deleted
                  </p>
                  <p className="text-xs text-slate-500">
                    This session record has been soft-deleted. The data is
                    retained for audit purposes but is no longer visible in
                    active views.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-slate-500" />
            <p className="text-xs text-slate-600">
              Access to this session record has been logged for compliance and
              audit purposes.
            </p>
          </div>
        </div>
      </main>

      <ConfirmationDialog
        open={deleteDialog}
        onOpenChange={setDeleteDialog}
        title="Delete Session Record"
        description="This will soft-delete the record. The data will be retained for audit purposes but hidden from active views."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        variant="destructive"
      />
    </div>
  );
}