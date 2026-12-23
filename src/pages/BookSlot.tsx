import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/FormField";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { listBookingsFor, listOpenSlots, requestBooking } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import {
  formatISTDate,
  formatISTFullDate,
  formatISTTime,
  getISTDayKeyByOffset,
  istDateTimeToUTC,
} from "@/lib/time";
import type { Booking, Slot } from "@/data/sampleData";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DAYS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "Day after", offset: 2 },
];

export default function BookSlot() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [selectedDayIndex, setSelectedDayIndex] = useState(1);
  const [slotsByDay, setSlotsByDay] = useState<Slot[][]>([[], [], []]);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [hasAutoSelected, setHasAutoSelected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [note, setNote] = useState("");
  const [booking, setBooking] = useState(false);
  const [successModalOpen, setSuccessModalOpen] = useState(false);

  const selectedDay = DAYS[selectedDayIndex];
  const dateKey = getISTDayKeyByOffset(selectedDay.offset);
  const slotsList = slotsByDay[selectedDayIndex] ?? [];

  const loadData = useCallback(async () => {
    if (!user.id) {
      setLoading(false);
      return;
    }
    try {
      const [d0Res, d1Res, d2Res, bookingsRes] = await Promise.allSettled([
        listOpenSlots(DAYS[0].offset),
        listOpenSlots(DAYS[1].offset),
        listOpenSlots(DAYS[2].offset),
        listBookingsFor(user.id),
      ]);

      const nextByDay: Slot[][] = [
        d0Res.status === "fulfilled" ? d0Res.value : [],
        d1Res.status === "fulfilled" ? d1Res.value : [],
        d2Res.status === "fulfilled" ? d2Res.value : [],
      ];
      setSlotsByDay(nextByDay);

      if (bookingsRes.status === "fulfilled") {
        setMyBookings(bookingsRes.value);
      }

      if (!hasAutoSelected) {
        const defaultOpenCount = nextByDay[selectedDayIndex]?.filter((s) => s.status === "open").length ?? 0;
        if (defaultOpenCount === 0) {
          const firstWithOpen = nextByDay.findIndex((dayList) =>
            dayList.some((s) => s.status === "open")
          );
          if (firstWithOpen !== -1) {
            setSelectedDayIndex(firstWithOpen);
          }
        }
        setHasAutoSelected(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load slots");
    } finally {
      setLoading(false);
    }
  }, [user.id, hasAutoSelected, selectedDayIndex]);

  useEffect(() => {
    setLoading(true);
    loadData();
    return subscribeToStore((cols) => {
      if (cols.includes("slots") || cols.includes("bookings")) loadData();
    });
  }, [loadData]);

  const handleBook = async () => {
    if (!selectedSlot || !user.id) return;
    setBooking(true);
    try {
      await requestBooking(user.id, selectedSlot.id, note);
      setSelectedSlot(null);
      setNote("");
      setSuccessModalOpen(true);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to request booking");
    } finally {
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
          Select an open time slot from the 3-day rolling schedule (IST timezone). Multiple students can request the same open slot; the counselor will review and assign.
        </p>
      </div>

      {/* Day Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Select day">
        {DAYS.map((day, index) => {
          const dayIso = istDateTimeToUTC(getISTDayKeyByOffset(day.offset), "12:00");
          const isSelected = index === selectedDayIndex;
          const openCount = (slotsByDay[index] ?? []).filter((s) => s.status === "open").length;
          return (
            <button
              key={day.label}
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setSelectedDayIndex(index);
                setSelectedSlot(null);
              }}
              className={cn(
                "px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border whitespace-nowrap flex items-center gap-2",
                isSelected
                  ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                  : "bg-white text-[#1B2F3A] border-[#D4E4E1] hover:bg-[#EEF5F4]"
              )}
            >
              <span>{day.label} ({formatISTDate(dayIso)})</span>
              <span
                className={cn(
                  "text-xs px-1.5 py-0.5 rounded-full font-semibold",
                  isSelected
                    ? "bg-teal-800 text-teal-50"
                    : openCount > 0
                    ? "bg-teal-50 text-teal-800 border border-teal-200"
                    : "bg-slate-100 text-slate-500"
                )}
              >
                {openCount}
              </span>
            </button>
          );
        })}
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Slots — {formatISTFullDate(istDateTimeToUTC(dateKey, "12:00"))}
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Click an open slot to request an appointment. Your request will be marked as pending.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading available slots...</p>
          ) : slotsList.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {slotsList.map((slot) => {
                const alreadyRequested = myBookings.some(
                  (b) =>
                    b.slotId === slot.id &&
                    (b.status === "requested" || b.status === "approved")
                );
                const isBooked = slot.status === "booked";
                const isOpen = slot.status === "open" && !alreadyRequested;
                const isSelected = selectedSlot?.id === slot.id;

                return (
                  <button
                    key={slot.id}
                    disabled={!isOpen}
                    onClick={() => setSelectedSlot(slot)}
                    className={cn(
                      "flex flex-col p-4 rounded-xl border text-left transition-all",
                      isSelected
                        ? "bg-teal-700 text-white border-teal-700 shadow-md"
                        : isOpen
                        ? "bg-white border-[#D4E4E1] hover:border-teal-600 text-[#1B2F3A]"
                        : "bg-slate-100 border-slate-200 text-slate-500 opacity-80 cursor-not-allowed"
                    )}
                  >
                    <div className="flex items-center justify-between w-full mb-2 gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        {formatISTTime(slot.startsAt)} – {formatISTTime(slot.endsAt)} IST
                      </span>
                      <span
                        className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0",
                          isSelected
                            ? "bg-teal-800 text-white"
                            : alreadyRequested
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : isBooked
                            ? "bg-slate-200 text-slate-700"
                            : "bg-teal-50 text-teal-800 border border-teal-200"
                        )}
                      >
                        {alreadyRequested
                          ? "Requested by you"
                          : isBooked
                          ? "Taken"
                          : "Open"}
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
        <Card className="rounded-2xl border-teal-600 bg-teal-50/40 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-heading text-[#1B2F3A]">
              Confirm Appointment Request
            </CardTitle>
            <CardDescription className="text-slate-600 text-sm">
              {selectedSlot.counselorName} • {formatISTDate(selectedSlot.startsAt)} at{" "}
              {formatISTTime(selectedSlot.startsAt)} IST
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField label="Note for Counselor (Optional)" id="booking-note">
              <Textarea
                id="booking-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Briefly describe what you'd like to discuss (sample data only)..."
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
        onConfirm={() => navigate("/student/dashboard")}
      />
    </div>
  );
}
