import type { ServiceType } from "@lbc/db/dashboard";

import { ATTENDANCE_COPY } from "@core/copy/attendance.copy";
import type {
  HeadcountGroupConfig,
  RecentServicesColumnConfig,
} from "@core/types/attendance.types";

/** Mirrors private.max_headcount() in Postgres. */
export const MAX_HEADCOUNT = 100_000;
export const MIN_HEADCOUNT = 0;
export const HEADCOUNT_STEP = 1;
/** Mirrors private.usher_edit_window_days() in Postgres (LBC-43). */
export const USHER_EDIT_WINDOW_DAYS = 7;
export const RECENT_SERVICES_LIMIT = 50;
export const MILLISECONDS_PER_DAY = 86_400_000;

export const SERVICE_TYPE_LABELS: Readonly<Record<ServiceType, string>> = {
  sunday: ATTENDANCE_COPY.serviceTypes.sunday,
  midweek: ATTENDANCE_COPY.serviceTypes.midweek,
  special: ATTENDANCE_COPY.serviceTypes.special,
  program: ATTENDANCE_COPY.serviceTypes.program,
};

export const HEADCOUNT_GROUPS: readonly HeadcountGroupConfig[] = [
  {
    key: "men",
    label: ATTENDANCE_COPY.groups.men,
    decreaseLabel: ATTENDANCE_COPY.stepper.decrease(ATTENDANCE_COPY.groups.men),
    increaseLabel: ATTENDANCE_COPY.stepper.increase(ATTENDANCE_COPY.groups.men),
  },
  {
    key: "women",
    label: ATTENDANCE_COPY.groups.women,
    decreaseLabel: ATTENDANCE_COPY.stepper.decrease(ATTENDANCE_COPY.groups.women),
    increaseLabel: ATTENDANCE_COPY.stepper.increase(ATTENDANCE_COPY.groups.women),
  },
  {
    key: "children",
    label: ATTENDANCE_COPY.groups.children,
    decreaseLabel: ATTENDANCE_COPY.stepper.decrease(ATTENDANCE_COPY.groups.children),
    increaseLabel: ATTENDANCE_COPY.stepper.increase(ATTENDANCE_COPY.groups.children),
  },
  {
    key: "visitors",
    label: ATTENDANCE_COPY.groups.visitors,
    decreaseLabel: ATTENDANCE_COPY.stepper.decrease(ATTENDANCE_COPY.groups.visitors),
    increaseLabel: ATTENDANCE_COPY.stepper.increase(ATTENDANCE_COPY.groups.visitors),
  },
];

export const RECENT_SERVICES_COLUMNS: readonly RecentServicesColumnConfig[] = [
  { id: "service", label: ATTENDANCE_COPY.recentServices.columns.service },
  { id: "men", label: ATTENDANCE_COPY.recentServices.columns.men, align: "right" },
  { id: "women", label: ATTENDANCE_COPY.recentServices.columns.women, align: "right" },
  { id: "children", label: ATTENDANCE_COPY.recentServices.columns.children, align: "right" },
  { id: "visitors", label: ATTENDANCE_COPY.recentServices.columns.visitors, align: "right" },
  { id: "total", label: ATTENDANCE_COPY.recentServices.columns.total, align: "right" },
  { id: "recorded", label: ATTENDANCE_COPY.recentServices.columns.recorded },
  {
    id: "action",
    label: ATTENDANCE_COPY.recentServices.columns.action,
    requiresRecordPermission: true,
  },
];
