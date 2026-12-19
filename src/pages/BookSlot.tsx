import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { slots } from "@/data/sampleData";
import { requestBooking } from "@/lib/api";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { addDays } from "date-fns";
import { cn } from "@/lib/utils";

const DAYS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "Day After", offset: 2 },
];

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

export default function BookSlot() {
  const navigate = useNavigate();
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<typeof slots[number] | null>(null);
  const [note, setNote] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const selectedDay = DAYS[selectedDayIndex];
  const targetDate = addDays(new Date(), selectedDay.offset);
  const dateStr = targetDate.toISOString().split("T")[0];

  const daySlots = slots.filter((s) => s.date === dateStr);

  const handleSelectSlot = (slot: typeof slots[number]) => {
    if (slot.status !== "available") return;
    setSelectedSlot(slot);
    setDialogOpen(true);
  };

  const handleConfirm = async () => {
    if (!selectedSlot) return;
    setLoading(true);
    try {
      await requestBooking(selectedSlot.id, note || undefined);
      toast.success("Session requested successfully");
      setDialogOpen(false);
      setSelectedSlot(null);
      setNote("");
      navigate("/student/dashboard");
    } catch (error) {
      toast.error("Failed to request slot");
    } finally {
      setLoading(false);
    }
  };

  const getDayButtonClass = (isSelected: boolean) => {
    return cn(
      "px-4 py-2 rounded-lg text-sm font-medium transition-all border whitespace-nowrap",
      isSelected
        ? "bg-teal-600 text-white border-teal-600"
        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
    );
  };

  const getSlotButtonClass = (isAvailable: boolean, isRequested: boolean) => {
    return cn(
      "flex flex-col items-center justify-center p-3 rounded-xl border transition-all text-center",
      isAvailable
        ? "bg-white border-teal-200 text-slate-900 hover:bg-teal-50 hover:border-teal-400"
        : isRequested
        ? "bg-amber-50 border-amber-200 text-amber-700"
        : "bg-slate-100 border-slate-200 text-slate-400"
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/student/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Book a Slot
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* Day Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          {DAYS.map((day, index) => {
            const date = addDays(new Date(), index);
            const isSelected = index === selectedDayIndex;
            return (
              <button
                key={day.label}
                onClick={() => setSelectedDayIndex(index)}
                className={getDayButtonClass(isSelected)}
              >
                {day.label} ({date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })})
              </button>
            );
          })}
        </div>

        {/* Time Grid */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Select a Time
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 p-4">
              {TIME_SLOTS.map((time) => {
                const slot = daySlots.find((s) => s.startTime === time);
                const isAvailable = slot?.status === "available";
                const isRequested = slot?.status === "requested";
                const isUnavailable = slot?.status === "unavailable" || slot?.status === "booked";

                return (
                  <button
                    key={time}
                    onClick={() => isAvailable && handleSelectSlot(slot!)}
                    disabled={!isAvailable}
                    className={getSlotButtonClass(isAvailable, isRequested)}
                  >
                    <Clock className="w-4 h-4 mb-1" />
                    <span className="text-sm font-medium">{time}</span>
                    {!isAvailable && (
                      <span className="text-[10px] uppercase mt-0.5">
                        {isRequested ? "Requested" : "Unavailable"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Legend */}
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <div className="w-3 h-3 rounded-full bg-teal-100 border border-teal-200" />
          <span>Available</span>
          <div className="w-3 h-3 rounded-full bg-amber-100 border border-amber-200 ml-4" />
          <span>Requested</span>
          <div className="w-3 h-3 rounded-full bg-slate-100 border border-slate-200 ml-4" />
          <span>Unavailable</span>
        </div>
      </main>

      {/* Confirmation Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Session</DialogTitle>
            <DialogDescription>
              Request a slot with {selectedSlot?.counselorName} on{" "}
              {selectedSlot?.date} at {selectedSlot?.startTime}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Additional Note (optional)
              </label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. I'd like to discuss exam anxiety..."
                className="h-24"
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setDialogOpen(false)} variant="outline">
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={loading || !selectedSlot}
              className="bg-teal-600 hover:bg-teal-700 text-white"
            >
              {loading ? "Requesting..." : "Confirm Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}