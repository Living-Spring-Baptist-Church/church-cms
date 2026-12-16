import type { BadgeVariant, SelectOption } from "@lbc/ui";
import type { MemberStatus } from "@lbc/db/dashboard";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type {
  AreaOption,
  HouseholdOption,
  MemberListFilters,
  MemberPageSize,
} from "@core/types/members.types";

const SMALL_MEMBER_PAGE_SIZE = 10;
const MEDIUM_MEMBER_PAGE_SIZE = 20;
/** pg_graphql's maximum rows a page, which the listMembers pgTAP suite pins. */
const LARGE_MEMBER_PAGE_SIZE = 30;

/** The rows per page the list offers, smallest first. */
export const MEMBER_PAGE_SIZES = [
  SMALL_MEMBER_PAGE_SIZE,
  MEDIUM_MEMBER_PAGE_SIZE,
  LARGE_MEMBER_PAGE_SIZE,
] as const satisfies readonly MemberPageSize[];

export const DEFAULT_MEMBER_PAGE_SIZE: MemberPageSize = SMALL_MEMBER_PAGE_SIZE;

/** Far past any real list, and keeps (page - 1) * 30 well inside GraphQL's 32 bit Int offset. */
export const MEMBER_PAGE_NUMBER_MAX = 100_000;

export const MEMBER_PAGE_SIZE_OPTIONS: readonly SelectOption[] = MEMBER_PAGE_SIZES.map(
  (pageSize) => ({ value: String(pageSize), label: String(pageSize) }),
);

/** Mirrors private.member_search_max_length(): longer search text is refused by the database. */
export const MEMBER_SEARCH_MAX_LENGTH = 100;

/** How long typing must pause before the list searches, so each keystroke is not a request. */
export const MEMBER_SEARCH_DEBOUNCE_MILLISECONDS = 300;

/**
 * One page of areas for the area filter. pg_graphql returns at most 30 rows a page; the church has a
 * handful of areas, so the filter reads one page and says so on screen if more exist.
 */
export const AREA_OPTIONS_PAGE_SIZE = 30;

/** Search parameter names of /members. */
export const MEMBER_LIST_PARAMS = {
  search: "q",
  status: "status",
  department: "department",
  area: "area",
  archived: "archived",
  page: "page",
  pageSize: "size",
} as const;

export const ARCHIVED_PARAM_VALUE = "true";

export const EMPTY_MEMBER_LIST_FILTERS: MemberListFilters = {
  search: "",
  status: null,
  departmentId: null,
  areaId: null,
  includeArchived: false,
};

/** Every member status, in the order the status filter offers them. */
export const MEMBER_STATUSES = [
  "active",
  "visitor",
  "inactive",
  "transferred",
  "deceased",
] as const satisfies readonly MemberStatus[];

export const MEMBER_STATUS_OPTIONS: readonly SelectOption[] = MEMBER_STATUSES.map((status) => ({
  value: status,
  label: MEMBERS_COPY.statusLabels[status],
}));

/** Active is the usual case, so it stays plain text; every other status gets a badge so it stands out. */
export const MEMBER_STATUS_BADGES: Readonly<Record<MemberStatus, BadgeVariant | null>> = {
  active: null,
  visitor: "info",
  inactive: "secondary",
  transferred: "secondary",
  deceased: "outline",
};

export const ARCHIVED_BADGE_VARIANT: BadgeVariant = "outline";

export type MemberTableColumn = {
  readonly id: string;
  readonly label: string;
};

/** The columns of the area membership registration sheet, in its order (MEM-06), then the status. */
export const MEMBER_TABLE_COLUMNS: readonly MemberTableColumn[] = [
  { id: "name", label: MEMBERS_COPY.columns.name },
  { id: "gender", label: MEMBERS_COPY.columns.gender },
  { id: "contact", label: MEMBERS_COPY.columns.contact },
  { id: "membershipNumber", label: MEMBERS_COPY.columns.membershipNumber },
  { id: "auxiliary", label: MEMBERS_COPY.columns.auxiliary },
  { id: "area", label: MEMBERS_COPY.columns.area },
  { id: "status", label: MEMBERS_COPY.columns.status },
];

/** The status a new record starts with on the form. */
export const DEFAULT_NEW_MEMBER_STATUS: MemberStatus = "active";

/** Gender and marital status are free text in the database; the form offers the usual answers. */
export const MEMBER_GENDER_OPTIONS: readonly SelectOption[] = Object.entries(
  MEMBERS_COPY.genderLabels,
).map(([gender, label]) => ({ value: gender, label }));

export const MEMBER_MARITAL_STATUS_OPTIONS: readonly SelectOption[] = Object.entries(
  MEMBERS_COPY.maritalStatusLabels,
).map(([maritalStatus, label]) => ({ value: maritalStatus, label }));

/** Matches private.max_name_length() in the database. */
export const MEMBER_NAME_MAX_LENGTH = 200;
export const MEMBER_EMAIL_MAX_LENGTH = 254;
/** Matches private.membership_number_max_length() and private.is_valid_membership_number(). */
export const MEMBERSHIP_NUMBER_MAX_LENGTH = 20;
export const MEMBERSHIP_NUMBER_PATTERN = /^[A-Za-z0-9/-]+$/;
/** Matches private.member_archive_reason_max_length(). */
export const MEMBER_ARCHIVE_REASON_MAX_LENGTH = 500;

/** Check-ins shown on the profile, newest first. */
export const MEMBER_PROFILE_ATTENDANCE_COUNT = 10;
/** pg_graphql's maximum rows a page; the household picker reads one page. */
export const HOUSEHOLD_OPTIONS_PAGE_SIZE = 30;
/** Likely duplicates listed before saving: a handful is enough to recognise the person. */
export const MEMBER_DUPLICATES_LIMIT = 5;

export function toAreaOptions(areas: readonly AreaOption[]): readonly SelectOption[] {
  return areas.map((area) => ({ value: area.id, label: area.name }));
}

/** The household's name with its address, so two households of the same name can be told apart. */
export function toHouseholdOptions(
  households: readonly HouseholdOption[],
): readonly SelectOption[] {
  return households.map((household) => ({
    value: household.id,
    label: household.address === null ? household.name : `${household.name}, ${household.address}`,
  }));
}
