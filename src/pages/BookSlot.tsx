import { useState, useEffect } from "react";
import { format, addDays } from "date-fns";
import { Calendar as CalendarIcon, Clock, User, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/FormField";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { slots, type Slot } from "@/data/sampleData";
import { getSlots, requestBooking } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DAYS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "Day after", offset: 2 },
];

export default function BookSlot() {
  const user = getCurrentUser();
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [slotsList, setSlotsList] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [note, setNote] = useState("");
  const [booking, setBooking] = useState(false);
  const [successModalOpen, setSuccessModalOpen] = useState(false);

  useEffect(() => {
    getSlots().then((data) => {
      setSlotsList(data);
      setLoading(false);
    });
  }, []);

  const selectedDay = DAYS[selectedDayIndex];
  const targetDate = addDays(new Date(), selectedDay.offset);
  const dateStr = format(targetDate, "yyyy-MM-dd");

  const daySlots = slotsList.filter((s) => s.date === dateStr);

  const handleBook = async () => {
    if (!selectedSlot) return;
    setBooking(true);
    try {
      await requestBooking({
        studentId: user.id,
        studentName: user.name,
        counselorId: selectedSlot.counselorId,
        counselorName: selectedSlot.counselorName,
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        note: note.trim() || undefined,
      });

      setSelectedSlot(null);
      setNote("");
      setBooking(false);
      setSuccessModalOpen(true);
    } catch {
      toast.error("Failed to request booking");
      setBooking(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Book a Counseling Slot
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Select an available time slot from the 3-day rolling schedule (IST timezone). Multiple students can request the same slot; the counselor will review and assign.
        </p>
      </div>

      {/* Day Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Select day">
        {DAYS.map((day, index) => {
          const date = addDays(new Date(), day.offset);
          const isSelected = index === selectedDayIndex;
          return (
            <button
              key={day.label}
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedDayIndex(index)}
              className={cn(
                "px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border whitespace-nowrap",
                isSelected
                  ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                  : "bg-white text-[#1B2F3A] border-[#D4E4E1] hover:bg-[#EEF5F4]"
              )}
            >
              {day.label} ({format(date, "d MMM")})
            </button>
          );
        })}
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Available Slots — {format(targetDate, "EEEE, d MMM")}
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Click an available slot to request an appointment. Your request will be marked as pending.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading available slots...</p>
          ) : daySlots.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {daySlots.map((slot) => {
                const isAvailable = slot.status === "available";
                const isSelected = selectedSlot?.id === slot.id;

                return (
                  <button
                    key={slot.id}
                    disabled={!isAvailable}
                    onClick={() => setSelectedSlot(slot)}
                    className={cn(
                      "flex flex-col p-4 rounded-xl border text-left transition-all",
                      isSelected
                        ? "bg-teal-700 text-white border-teal-700 shadow-md"
                        : isAvailable
                        ? "bg-white border-[#D4E4E1] hover:border-teal-600 text-[#1B2F3A]"
                        : "bg-slate-100 border-slate-200 text-slate-400 opacity-70 cursor-not-allowed"
                    )}
                  >
                    <div className="flex items-center justify-between w-full mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        {slot.startTime} – {slot.endTime} IST
                      </span>
                      <span
                        className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full font-medium",
                          isSelected
                            ? "bg-teal-800 text-white"
                            : isAvailable
                            ? "bg-teal-50 text-teal-800 border border-teal-200"
                            : "bg-slate-200 text-slate-600"
                        )}
                      >
                        {isAvailable ? "Available" : "Booked"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <User className="w-4 h-4 shrink-0 opacity-75" />
                      <span className="truncate">{slot.counselorName}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500 text-sm">
              No slots available for this day. Please check another day.
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSlot && (
        <Card className="rounded-2xl border-teal-600 bg-teal-50/40 shadow-sm animate-in fade-in-50">
          <CardHeader>
            <CardTitle className="text-base font-heading text-[#1B2F3A]">
              Confirm Appointment Request
            </CardTitle>
            <CardDescription className="text-slate-600 text-sm">
              {selectedSlot.counselorName} • {selectedSlot.date} at {selectedSlot.startTime} IST
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField label="Note for Counselor (Optional)" id="booking-note">
              <Textarea
                id="booking-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Briefly describe what you'd like to discuss..."
                className="bg-white border-[#D4E4E1] rounded-xl h-24"
              />
            </FormField>
            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setSelectedSlot(null)}
                className="border-[#D4E4E1] rounded-lg"
              >
                Cancel
              </Button>
              <Button
                onClick={handleBook}
                disabled={booking}
                className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
              >
                {booking ? "Submitting..." : "Confirm Request"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Success Popup Dialog */}
      <ConfirmationDialog
        open={successModalOpen}
        onOpenChange={setSuccessModalOpen}
        title="Request Submitted Successfully"
        description="We will inform you when the slot is booked."
        confirmLabel="View My Sessions"
        cancelLabel="Book Another"
        variant="default"
        onConfirm={() => {
          window.location.assign("/student/dashboard");
        }}
      />
    </div>
  );
}
