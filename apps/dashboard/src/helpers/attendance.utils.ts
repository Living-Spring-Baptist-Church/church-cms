import { ATTENDANCE_COPY } from "@core/copy/attendance.copy";
import {
  MAX_HEADCOUNT,
  MILLISECONDS_PER_DAY,
  MIN_HEADCOUNT,
  USHER_EDIT_WINDOW_DAYS,
} from "@core/data/attendance.data";
import { CHURCH_LOCALE } from "@core/data/church.data";
import { ROUTES } from "@core/data/routes.data";
import type {
  AttendanceCountRecord,
  HeadcountDraftValues,
  HeadcountValues,
  ServiceAttendanceSummary,
} from "@core/types/attendance.types";
import { toChurchIsoDate } from "@helpers/date.utils";

const DECIMAL_RADIX = 10;
const NON_NEGATIVE_INT_PATTERN = /^\d+$/;
const UTC_MIDNIGHT_SUFFIX = "T00:00:00Z";

export function calculateHeadcountTotal(counts: HeadcountValues): number {
  return counts.men + counts.women + counts.children + counts.visitors;
}

export function calculateDraftHeadcountTotal(drafts: HeadcountDraftValues): number {
  return (
    parseDraftCount(drafts.men) +
    parseDraftCount(drafts.women) +
    parseDraftCount(drafts.children) +
    parseDraftCount(drafts.visitors)
  );
}

/** Parses a draft input for the live total; empty or invalid values count as 0. */
export function parseDraftCount(raw: string): number {
  const trimmed = raw.trim();
  if (!NON_NEGATIVE_INT_PATTERN.test(trimmed)) {
    return MIN_HEADCOUNT;
  }
  const parsed = Number.parseInt(trimmed, DECIMAL_RADIX);
  if (!Number.isFinite(parsed) || parsed < MIN_HEADCOUNT) {
    return MIN_HEADCOUNT;
  }
  return Math.min(parsed, MAX_HEADCOUNT);
}

export function stepDraftCount(raw: string, delta: number): string {
  const next = parseDraftCount(raw) + delta;
  const clamped = Math.min(Math.max(next, MIN_HEADCOUNT), MAX_HEADCOUNT);
  return String(clamped);
}

export function toHeadcountDraftValues(count: AttendanceCountRecord | null): HeadcountDraftValues {
  if (count === null) {
    return { men: "0", women: "0", children: "0", visitors: "0" };
  }
  return {
    men: String(count.men),
    women: String(count.women),
    children: String(count.children),
    visitors: String(count.visitors),
  };
}

function isoDateDaysDifference(laterIsoDate: string, earlierIsoDate: string): number {
  const laterMs = Date.parse(`${laterIsoDate}${UTC_MIDNIGHT_SUFFIX}`);
  const earlierMs = Date.parse(`${earlierIsoDate}${UTC_MIDNIGHT_SUFFIX}`);
  return Math.round((laterMs - earlierMs) / MILLISECONDS_PER_DAY);
}

export type UsherWindowOptions = {
  readonly startsAt: string;
  readonly todayIsoDate: string;
  readonly timeZone: string;
};

/** Mirrors private.is_within_usher_edit_window(): future services and services up to 7 church days ago. */
export function isWithinUsherEditWindow(options: UsherWindowOptions): boolean {
  const serviceIsoDate = toChurchIsoDate(new Date(options.startsAt), options.timeZone);
  return isoDateDaysDifference(options.todayIsoDate, serviceIsoDate) <= USHER_EDIT_WINDOW_DAYS;
}

export type CanEditServiceCountOptions = UsherWindowOptions & {
  readonly canRecord: boolean;
  readonly isOfficeStaff: boolean;
};

export function canEditServiceCount(options: CanEditServiceCountOptions): boolean {
  if (!options.canRecord) {
    return false;
  }
  if (options.isOfficeStaff) {
    return true;
  }
  return isWithinUsherEditWindow(options);
}

export type OrderServicesOptions = {
  readonly services: readonly ServiceAttendanceSummary[];
  readonly todayIsoDate: string;
  readonly nowIso: string;
  readonly timeZone: string;
};

/** Orders today's services first (chronological), then past (newest first), then future (soonest first). */
export function orderServicesForAttendance(
  options: OrderServicesOptions,
): readonly ServiceAttendanceSummary[] {
  const { services, todayIsoDate, timeZone } = options;
  const todayServices: ServiceAttendanceSummary[] = [];
  const pastServices: ServiceAttendanceSummary[] = [];
  const futureServices: ServiceAttendanceSummary[] = [];

  for (const service of services) {
    const serviceDay = toChurchIsoDate(new Date(service.startsAt), timeZone);
    if (serviceDay === todayIsoDate) {
      todayServices.push(service);
    } else if (serviceDay < todayIsoDate) {
      pastServices.push(service);
    } else {
      futureServices.push(service);
    }
  }

  todayServices.sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  pastServices.sort((left, right) => right.startsAt.localeCompare(left.startsAt));
  futureServices.sort((left, right) => left.startsAt.localeCompare(right.startsAt));

  return [...todayServices, ...pastServices, ...futureServices];
}

function pickTodayDefault(
  todayServices: readonly ServiceAttendanceSummary[],
  nowIso: string,
): string | null {
  const startedToday = todayServices.filter((service) => service.startsAt <= nowIso);
  if (startedToday.length > 0) {
    return startedToday.at(-1)?.id ?? null;
  }
  return todayServices.at(0)?.id ?? null;
}

function firstId(services: readonly ServiceAttendanceSummary[]): string | null {
  return services[0]?.id ?? null;
}

function pickDefaultWhenNoServiceToday(options: {
  readonly ordered: readonly ServiceAttendanceSummary[];
  readonly todayIsoDate: string;
  readonly timeZone: string;
  readonly isUsherOnly: boolean;
}): string | null {
  const { ordered, todayIsoDate, timeZone, isUsherOnly } = options;
  const pastServices = ordered.filter(
    (service) => toChurchIsoDate(new Date(service.startsAt), timeZone) < todayIsoDate,
  );
  if (!isUsherOnly) {
    return firstId(pastServices) ?? firstId(ordered);
  }
  const editablePast = pastServices.find((service) =>
    isWithinUsherEditWindow({ startsAt: service.startsAt, todayIsoDate, timeZone }),
  );
  const upcoming = ordered.find(
    (service) => toChurchIsoDate(new Date(service.startsAt), timeZone) > todayIsoDate,
  );
  return editablePast?.id ?? upcoming?.id ?? firstId(ordered);
}

export type SelectDefaultServiceOptions = OrderServicesOptions & {
  readonly requestedServiceId: string | null;
  readonly isUsherOnly: boolean;
};

/** Chooses the service opened by default: requested URL id, else today's service, else most relevant recent service. */
export function selectDefaultServiceId(options: SelectDefaultServiceOptions): string | null {
  const { services, requestedServiceId, todayIsoDate, nowIso, timeZone, isUsherOnly } = options;
  if (services.length === 0) {
    return null;
  }
  if (
    requestedServiceId !== null &&
    services.some((service) => service.id === requestedServiceId)
  ) {
    return requestedServiceId;
  }
  const ordered = orderServicesForAttendance({ services, todayIsoDate, nowIso, timeZone });
  const todayServices = ordered.filter(
    (service) => toChurchIsoDate(new Date(service.startsAt), timeZone) === todayIsoDate,
  );
  if (todayServices.length > 0) {
    return pickTodayDefault(todayServices, nowIso);
  }
  return pickDefaultWhenNoServiceToday({ ordered, todayIsoDate, timeZone, isUsherOnly });
}

export type FormatServiceOptionLabelOptions = {
  readonly service: ServiceAttendanceSummary;
  readonly todayIsoDate: string;
  readonly timeZone: string;
};

function formatTimeOnly(isoTimestamp: string, timeZone: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(isoTimestamp));
}

function formatCompactDateTime(isoTimestamp: string, timeZone: string): string {
  return new Intl.DateTimeFormat(CHURCH_LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(isoTimestamp));
}

export function formatServiceOptionLabel(options: FormatServiceOptionLabelOptions): string {
  const { service, todayIsoDate, timeZone } = options;
  const serviceDay = toChurchIsoDate(new Date(service.startsAt), timeZone);
  if (serviceDay === todayIsoDate) {
    return `${ATTENDANCE_COPY.form.todayTag}, ${formatTimeOnly(service.startsAt, timeZone)} - ${service.name}`;
  }
  return `${formatCompactDateTime(service.startsAt, timeZone)} - ${service.name}`;
}

export function buildAttendanceHref(serviceId?: string | null): string {
  if (!serviceId) {
    return ROUTES.attendance;
  }
  return `${ROUTES.attendance}?service=${encodeURIComponent(serviceId)}`;
}

export function mergeSavedCount(
  services: readonly ServiceAttendanceSummary[],
  saved: AttendanceCountRecord,
): readonly ServiceAttendanceSummary[] {
  return services.map((service) =>
    service.id === saved.serviceId ? { ...service, count: saved } : service,
  );
}
