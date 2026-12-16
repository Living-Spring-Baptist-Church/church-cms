import { CHURCH_LOCALE, CHURCH_TIME_ZONE } from "@core/data/church.data";
import { AFTERNOON_START_HOUR, EVENING_START_HOUR } from "@core/data/shell.data";
import type { PartOfDay } from "@core/types/shell.types";

/** Formats an ISO timestamp as, for example, "Sunday, 25 October 2026 at 09:00" in church time. */
export function formatServiceDateTime(isoTimestamp: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: CHURCH_TIME_ZONE,
  }).format(new Date(isoTimestamp));
}

/** Formats a moment as, for example, "Tuesday 1 December 2026" in church time. */
export function formatLongDate(moment: Date): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: CHURCH_TIME_ZONE,
  }).format(moment);
}

function churchHourOf(moment: Date): number {
  const hour = new Intl.DateTimeFormat(CHURCH_LOCALE, {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: CHURCH_TIME_ZONE,
  }).format(moment);
  return Number(hour);
}

/** Morning until noon, afternoon until five, evening after that, all in church time. */
export function partOfDayAt(moment: Date): PartOfDay {
  const hour = churchHourOf(moment);
  if (hour < AFTERNOON_START_HOUR) {
    return "morning";
  }
  return hour < EVENING_START_HOUR ? "afternoon" : "evening";
}

// A date with no time of day names the same calendar day everywhere, so it is read and shown in UTC.
const DATE_ONLY_TIME_ZONE = "UTC";

/** Formats an ISO date such as "2026-12-01" as "December 2026". Null when the date cannot be read. */
export function formatMonthYear(isoDate: string): string | null {
  const day = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    month: "long",
    year: "numeric",
    timeZone: DATE_ONLY_TIME_ZONE,
  }).format(day);
}
