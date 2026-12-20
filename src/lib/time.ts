const IST_TIMEZONE = "Asia/Kolkata";

export function formatISTDate(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatISTFullDate(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatISTTime(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatISTDateTime(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function getISTDateKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * Returns the YYYY-MM-DD key in IST for `offset` days from now (0 = Today, 1 = Tomorrow, 2 = Day after).
 */
export function getISTDayKeyByOffset(offset: number): string {
  const now = new Date();
  const target = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
  return getISTDateKey(target);
}

/**
 * Converts an IST YYYY-MM-DD and HH:mm into a UTC ISO string using Intl timezone offset calculation
 * (never hardcoding +05:30).
 */
export function istDateTimeToUTC(dateKey: string, timeHHMM: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = timeHHMM.split(":").map(Number);

  // Start with a UTC guess
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Format that UTC instant in Asia/Kolkata to find the actual offset
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(utcGuess));

  const getPart = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
  const istHour = getPart("hour") === 24 ? 0 : getPart("hour");
  const istAsUtc = Date.UTC(
    getPart("year"),
    getPart("month") - 1,
    getPart("day"),
    istHour,
    getPart("minute"),
    0,
    0
  );
  const offsetMs = istAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs).toISOString();
}
