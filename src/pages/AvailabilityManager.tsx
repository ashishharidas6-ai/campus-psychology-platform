import { useState, useEffect, useCallback } from "react";
import { Clock, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  closeSlot,
  listCounselorSlots,
  openSlots,
} from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import {
  formatISTDate,
  formatISTFullDate,
  formatISTTime,
  getISTDayKeyByOffset,
  istDateTimeToUTC,
} from "@/lib/time";
import type { Slot } from "@/data/sampleData";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DAYS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "Day after", offset: 2 },
];

const TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
];

function addMinutesHHMM(time: string, minsToAdd: number): string {
  const [hours, mins] = time.split(":").map(Number);
  const totalMins = hours * 60 + mins + minsToAdd;
  const endHours = Math.floor(totalMins / 60)
    .toString()
    .padStart(2, "0");
  const endMins = (totalMins % 60).toString().padStart(2, "0");
  return `${endHours}:${endMins}`;
}

export default function AvailabilityManager() {
  const user = getCurrentUser();
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [daySlots, setDaySlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyTime, setBusyTime] = useState<string | null>(null);

  const selectedDay = DAYS[selectedDayIndex];
  const dateKey = getISTDayKeyByOffset(selectedDay.offset);

  const loadSlots = useCallback(async () => {
    if (!user.id) return;
    try {
      const list = await listCounselorSlots(user.id, selectedDay.offset);
      setDaySlots(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load slots");
    } finally {
      setLoading(false);
    }
  }, [user.id, selectedDay.offset]);

  useEffect(() => {
    setLoading(true);
    loadSlots();
    return subscribeToStore((cols) => {
      if (cols.includes("slots")) loadSlots();
    });
  }, [loadSlots]);

  const toggleSlotStatus = async (time: string) => {
    if (!user.id || busyTime) return;
    const startsAtIso = istDateTimeToUTC(dateKey, time);
    if (new Date(startsAtIso).getTime() <= Date.now()) {
      toast.error("Cannot modify a slot in the past.");
      return;
    }

    const existing = daySlots.find((s) => formatISTTime(s.startsAt) === time);
    if (existing?.status === "booked") {
      toast.error("This slot is already booked by a student.");
      return;
    }

    setBusyTime(time);
    try {
      if (existing && existing.status === "open") {
        await closeSlot(user.id, existing.id);
        toast.success("Slot closed");
      } else {
        await openSlots(user.id, [
          {
            dateKey,
            startTime: time,
            endTime: addMinutesHHMM(time, 45),
          },
        ]);
        toast.success("Slot marked as open");
      }
      await loadSlots();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update slot");
    } finally {
      setBusyTime(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Availability Manager
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Manage your 3-day rolling schedule (IST timezone). Click any future slot to toggle between open and closed.
        </p>
      </div>

      {/* Day Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Select day">
        {DAYS.map((day, index) => {
          const dayIso = istDateTimeToUTC(getISTDayKeyByOffset(day.offset), "12:00");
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
              {day.label} ({formatISTDate(dayIso)})
            </button>
          );
        })}
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Rolling Schedule — {formatISTFullDate(istDateTimeToUTC(dateKey, "12:00"))}
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            <span className="inline-block w-3 h-3 bg-teal-100 border border-teal-600 rounded mr-1.5 align-middle"></span>
            Green slots are open for students.
            <span className="inline-block w-3 h-3 bg-slate-100 border border-slate-200 rounded ml-4 mr-1.5 align-middle"></span>
            Gray slots are closed or past.
            <span className="inline-block w-3 h-3 bg-amber-100 border border-amber-300 rounded ml-4 mr-1.5 align-middle"></span>
            Amber slots are booked.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading schedule...</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {TIME_SLOTS.map((time) => {
                const slot = daySlots.find((s) => formatISTTime(s.startsAt) === time);
                const startsAtIso = istDateTimeToUTC(dateKey, time);
                const isPast = new Date(startsAtIso).getTime() <= Date.now();
                const status = slot ? slot.status : "closed";
                const isBooked = status === "booked";
                const isOpen = status === "open";

                return (
                  <button
                    key={time}
                    disabled={isPast || isBooked || busyTime === time}
                    onClick={() => toggleSlotStatus(time)}
                    className={cn(
                      "flex flex-col items-center justify-center p-4 rounded-xl border transition-all text-center",
                      isPast
                        ? "bg-slate-50 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed"
                        : isOpen
                        ? "bg-teal-50 border-teal-600 text-teal-950 shadow-sm ring-2 ring-teal-600/20"
                        : isBooked
                        ? "bg-amber-50 border-amber-300 text-amber-900 cursor-not-allowed"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300"
                    )}
                  >
                    <Clock
                      className={cn(
                        "w-4 h-4 mb-1",
                        isOpen ? "text-teal-700" : "text-slate-400"
                      )}
                    />
                    <span className="text-sm font-semibold">{time} IST</span>
                    <span className="text-[11px] mt-1 font-medium inline-flex items-center gap-1">
                      {isPast ? (
                        "Past"
                      ) : isOpen ? (
                        <>
                          <Check className="w-3 h-3 text-teal-700" />
                          Open
                        </>
                      ) : isBooked ? (
                        "Booked"
                      ) : (
                        "Closed"
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
