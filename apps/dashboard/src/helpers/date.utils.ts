import { CHURCH_LOCALE, CHURCH_TIME_ZONE } from "@core/data/church.data";
import { AFTERNOON_START_HOUR, EVENING_START_HOUR } from "@core/data/shell.data";
import type { PartOfDay } from "@core/types/shell.types";

/** True when the runtime knows the IANA time zone name, such as "Africa/Accra". */
export function isValidTimeZone(timeZone: string): boolean {
  if (timeZone.trim() === "") {
    return false;
  }
  try {
    return Intl.DateTimeFormat(CHURCH_LOCALE, { timeZone }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
}

/** Formats an ISO timestamp as, for example, "Sunday, 25 October 2026 at 09:00" in church time. */
export function formatServiceDateTime(isoTimestamp: string, timeZone: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(isoTimestamp));
}

/** Formats a moment as, for example, "Tuesday 1 December 2026" in church time. */
export function formatLongDate(moment: Date, timeZone: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(moment);
}

/** Formats an ISO timestamp as, for example, "1 Dec 2026, 09:00" in church time. */
export function formatShortDateTime(isoTimestamp: string, timeZone: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(isoTimestamp));
}

// A calendar date (a birthday, a join date) has no time of day, so it is read and shown in UTC and never shifts.
const CALENDAR_DATE_TIME_ZONE = "UTC";
// en-CA formats a date as YYYY-MM-DD, the form a date input and the API use.
const ISO_DATE_LOCALE = "en-CA";

/** Formats a calendar date such as "1980-04-12" as "12 April 1980". */
export function formatCalendarDate(isoDate: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: CALENDAR_DATE_TIME_ZONE,
  }).format(new Date(isoDate));
}

/** The calendar date of a moment in church time, as YYYY-MM-DD. */
export function toChurchIsoDate(moment: Date, timeZone: string = CHURCH_TIME_ZONE): string {
  return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(moment);
}

function churchHourOf(moment: Date, timeZone: string): number {
  const hour = new Intl.DateTimeFormat(CHURCH_LOCALE, {
    hour: "numeric",
    hourCycle: "h23",
    timeZone,
  }).format(moment);
  return Number(hour);
}

/** Morning until noon, afternoon until five, evening after that, all in church time. */
export function partOfDayAt(moment: Date, timeZone: string): PartOfDay {
  const hour = churchHourOf(moment, timeZone);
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
