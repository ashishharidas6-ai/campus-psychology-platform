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
    setSlotsList((prev) =>
      prev.map((s) => {
        if (s.date === dateStr && s.startTime === time && s.counselorId === "user-2") {
          const nextStatus = s.status === "available" ? "unavailable" : "available";
          return { ...s, status: nextStatus as Slot["status"] };
        }
        return s;
      })
    );
    toast.success("Availability updated");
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
          Manage your 3-day rolling schedule (IST timezone). Click a time slot to toggle availability.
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
                  ? "bg-teal-700 text-white border-teal-700"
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
            Green slots are open for students. Gray slots are unavailable.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {TIME_SLOTS.map((time) => {
              const slot = daySlots.find((s) => s.startTime === time);
              const isAvailable = slot?.status === "available";

              return (
                <button
                  key={time}
                  onClick={() => toggleSlotStatus(time)}
                  className={cn(
                    "flex flex-col items-center justify-center p-4 rounded-xl border transition-all text-center",
                    isAvailable
                      ? "bg-teal-50 border-teal-600 text-teal-900 shadow-sm"
                      : "bg-slate-100 border-slate-200 text-slate-500"
                  )}
                >
                  <Clock className="w-4 h-4 mb-1" />
                  <span className="text-sm font-semibold">{time} IST</span>
                  <span className="text-[11px] mt-1 font-medium inline-flex items-center gap-1">
                    {isAvailable ? (
                      <>
                        <Check className="w-3 h-3 text-teal-700" />
                        Available
                      </>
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
              onClick={() => toast.success("Availability schedule saved")}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
            >
              Save Schedule
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
