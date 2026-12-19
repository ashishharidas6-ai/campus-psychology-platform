import { useState } from "react";
import { format, addDays } from "date-fns";
import { Clock, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { slots, type Slot } from "@/data/sampleData";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DAYS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "Day after", offset: 2 },
];

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

export default function AvailabilityManager() {
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [slotsList, setSlotsList] = useState<Slot[]>(slots);

  const selectedDay = DAYS[selectedDayIndex];
  const targetDate = addDays(new Date(), selectedDay.offset);
  const dateStr = format(targetDate, "yyyy-MM-dd");

  const toggleSlotStatus = (time: string) => {
    setSlotsList((prev) => {
      const existingIndex = prev.findIndex(
        (s) => s.date === dateStr && s.startTime === time && s.counselorId === "user-2"
      );

      if (existingIndex >= 0) {
        const current = prev[existingIndex];
        if (current.status === "booked") {
          toast.error("This slot is already booked by a student.");
          return prev;
        }
        const nextStatus = current.status === "available" ? "unavailable" : "available";
        const updated = [...prev];
        updated[existingIndex] = { ...current, status: nextStatus as Slot["status"] };
        toast.success(nextStatus === "available" ? "Slot marked as available" : "Slot marked as unavailable");
        return updated;
      } else {
        // Create new slot as available
        const [hours, mins] = time.split(":").map(Number);
        const totalMins = hours * 60 + mins + 45;
        const endHours = Math.floor(totalMins / 60).toString().padStart(2, "0");
        const endMins = (totalMins % 60).toString().padStart(2, "0");
        const endTimeStr = `${endHours}:${endMins}`;

        const newSlot: Slot = {
          id: `slot-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          counselorId: "user-2",
          counselorName: "Dr. Sarah Johnson",
          date: dateStr,
          startTime: time,
          endTime: endTimeStr,
          status: "available",
        };
        toast.success("Slot marked as available");
        return [...prev, newSlot];
      }
    });
  };

  const daySlots = slotsList.filter(
    (s) => s.date === dateStr && s.counselorId === "user-2"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Availability Manager
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Manage your 3-day rolling schedule (IST timezone). Click any time slot to instantly toggle between available and unavailable.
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
            Rolling Schedule — {format(targetDate, "EEEE, d MMM")}
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            <span className="inline-block w-3 h-3 bg-teal-100 border border-teal-600 rounded mr-1.5 align-middle"></span>
            Green slots are open for students.
            <span className="inline-block w-3 h-3 bg-slate-100 border border-slate-200 rounded ml-4 mr-1.5 align-middle"></span>
            Gray slots are unavailable.
            <span className="inline-block w-3 h-3 bg-amber-100 border border-amber-300 rounded ml-4 mr-1.5 align-middle"></span>
            Amber slots are booked.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {TIME_SLOTS.map((time) => {
              const slot = daySlots.find((s) => s.startTime === time);
              const status = slot ? slot.status : "unavailable";

              return (
                <button
                  key={time}
                  onClick={() => toggleSlotStatus(time)}
                  className={cn(
                    "flex flex-col items-center justify-center p-4 rounded-xl border transition-all text-center",
                    status === "available"
                      ? "bg-teal-50 border-teal-600 text-teal-950 shadow-sm ring-2 ring-teal-600/20"
                      : status === "booked"
                      ? "bg-amber-50 border-amber-300 text-amber-900 cursor-not-allowed"
                      : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 hover:border-slate-300"
                  )}
                >
                  <Clock className={cn("w-4 h-4 mb-1", status === "available" ? "text-teal-700" : "text-slate-400")} />
                  <span className="text-sm font-semibold">{time} IST</span>
                  <span className="text-[11px] mt-1 font-medium inline-flex items-center gap-1">
                    {status === "available" ? (
                      <>
                        <Check className="w-3 h-3 text-teal-700" />
                        Available
                      </>
                    ) : status === "booked" ? (
                      "Booked"
                    ) : (
                      "Unavailable"
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-[#D4E4E1] flex justify-end">
            <Button
              onClick={() => toast.success("Availability schedule saved successfully!")}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg shadow-sm"
            >
              Save Schedule
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
