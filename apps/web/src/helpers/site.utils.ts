import {
  CONTENT_MEDIA_PUBLIC_PATH,
  DEFAULT_SITE_URL,
  ISO_WEEKDAY_NAMES,
  MAX_META_DESCRIPTION_LENGTH,
} from "@core/data/site.data";
import type { PublicQuote } from "@core/types/home.types";

const TIME_PATTERN = /^(\d{1,2}):(\d{2})/;
const HOURS_PER_HALF_DAY = 12;
const ELLIPSIS_LENGTH = 3;

function normalizeOriginUrl(candidate: string | undefined): URL | null {
  const trimmed = candidate?.trim() ?? "";
  if (trimmed === "") {
    return null;
  }
  const withScheme = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return new URL(parsed.origin);
  } catch {
    return null;
  }
}

/** Resolves the public site's base URL for Open Graph metadata. */
export function resolveSiteBaseUrl(source: Readonly<Record<string, string | undefined>>): URL {
  const candidates = [
    source.PUBLIC_SITE_URL,
    source.VERCEL_PROJECT_PRODUCTION_URL,
    source.VERCEL_URL,
  ];
  for (const candidate of candidates) {
    const resolved = normalizeOriginUrl(candidate);
    if (resolved !== null) {
      return resolved;
    }
  }
  return new URL(DEFAULT_SITE_URL);
}

/** Builds a public Storage URL for a content-media image path, or null when unset. */
export function buildContentMediaUrl(supabaseUrl: string, imagePath: string | null): string | null {
  const trimmed = imagePath?.trim() ?? "";
  if (trimmed === "") {
    return null;
  }
  return `${supabaseUrl}${CONTENT_MEDIA_PUBLIC_PATH}/${trimmed}`;
}

/** Formats an ISO timestamp as a readable date in the church time zone. */
export function formatAnnouncementDate(isoTimestamp: string | null, timeZone: string): string {
  if (isoTimestamp === null) {
    return "";
  }
  const parsedDate = new Date(isoTimestamp);
  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsedDate);
  } catch {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsedDate);
  }
}

/** Formats an ISO weekday (1 to 7) and HH:MM[:SS] start time into a readable schedule. */
export function formatServiceSchedule(dayOfWeek: number, startsAtTime: string): string {
  const weekday = ISO_WEEKDAY_NAMES[dayOfWeek] ?? "";
  const match = TIME_PATTERN.exec(startsAtTime.trim());
  if (match === null) {
    return weekday;
  }
  const rawHour = Number(match[1]);
  const minutes = match[2] ?? "00";
  const period = rawHour >= HOURS_PER_HALF_DAY ? "PM" : "AM";
  const hour12 = rawHour % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY;
  const formattedTime = `${String(hour12)}:${minutes} ${period}`;
  return weekday === "" ? formattedTime : `${weekday} at ${formattedTime}`;
}

/** Builds an Open Graph description from the current quote, trimmed to 160 characters. */
export function buildHomeMetaDescription(quote: PublicQuote | null, fallback: string): string {
  if (quote === null) {
    return fallback;
  }
  const combined = `${quote.body.trim()} (${quote.source.trim()})`;
  if (combined.length <= MAX_META_DESCRIPTION_LENGTH) {
    return combined;
  }
  const shortened = combined.slice(0, MAX_META_DESCRIPTION_LENGTH - ELLIPSIS_LENGTH).trimEnd();
  return `${shortened}...`;
}
