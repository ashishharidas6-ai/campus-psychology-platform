import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, Plus, Trash2, Clock, User, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { slots } from "@/data/sampleData";
import { addDays, format } from "date-fns";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { toast } from "sonner";

const DAYS = 3;

export default function AvailabilityManager() {
  const navigate = useNavigate();
  const [cancelDialog, setCancelDialog] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const baseDate = new Date();
  const days = Array.from({ length: DAYS }, (_, i) =>
    addDays(baseDate, i)
  );

  const daySlots = days.map((day) => {
    const dateStr = format(day, "yyyy-MM-dd");
    return {
      date: day,
      dateStr,
      slots: slots.filter((s) => s.date === dateStr),
    };
  });

  const handleAddSlot = (dateStr: string) => {
    toast.success(`Slot added for ${dateStr}`);
  };

  const handleCancel = async (slotId: string) => {
    setLoading(true);
    try {
      // Stub - in real app would call API
      toast.success("Booking cancelled");
      setCancelDialog(null);
    } catch (error) {
      toast.error("Failed to cancel booking");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/counselor/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Availability Manager
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-heading font-bold text-slate-900 mb-1">
              Manage Your Availability
            </h2>
            <p className="text-slate-600 text-sm">
              Add open slots or cancel existing bookings
            </p>
          </div>
          <Button
            onClick={() => handleAddSlot(format(addDays(new Date(), 1), "yyyy-MM-dd"))}
            className="bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Slot
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {daySlots.map((day) => (
            <Card key={day.dateStr} className="h-full">
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-slate-900">
                  {day.date.toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 p-3">
                <div className="space-y-2">
                  {day.slots.length > 0 ? (
                    day.slots.map((slot) => {
                      const isLocked = slot.status === "booked";
                      return (
                        <div
                          key={slot.id}
                          className={`
                            flex items-center justify-between p-2 rounded-lg border
                            ${isLocked
                              ? "bg-amber-50 border-amber-100"
                              : slot.status === "available"
                              ? "bg-teal-50 border-teal-100"
                              : "bg-slate-50 border-slate-100"
                          }`}
                        >
                          <div className="flex-1">
                            <p className="text-xs font-medium text-slate-900">
                              {slot.startTime} - {slot.endTime}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {slot.counselorName}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <StatusChip status={slot.status as any} />
                            {isLocked && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => setCancelDialog(slot.id)}
                                className="px-2 py-1 text-xs"
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-xs text-slate-400">No slots</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>

      <ConfirmationDialog
        open={cancelDialog !== null}
        onOpenChange={(open) => {
          if (!open) setCancelDialog(null);
        }}
        title="Cancel Booking"
        description="Are you sure you want to cancel this booking? The student will be notified."
        confirmLabel="Cancel Booking"
        cancelLabel="Keep"
        onConfirm={() => handleCancel(cancelDialog!)}
        variant="destructive"
      />
    </div>
  );
}