import {
  ATTENDANCE_RECORD_ROLES,
  FINANCE_ROLES,
  MEMBER_LIST_ROLES,
  VISITOR_CARE_ROLES,
  type StaffRoleName,
} from "@core/auth/roles";
import { OVERVIEW_COPY } from "@core/copy/overview.copy";
import { ROUTES } from "@core/data/routes.data";
import type { RoleGatedLink } from "@core/types/navigation.types";
import type { MemberChartId, MemberCounts } from "@core/types/overview.types";

export const OVERVIEW_CARD_IDS = {
  memberStatistics: "memberStatistics",
  lastSundayAttendance: "lastSundayAttendance",
  monthToDateGiving: "monthToDateGiving",
  overdueFollowUps: "overdueFollowUps",
} as const;

export type OverviewCardId = (typeof OVERVIEW_CARD_IDS)[keyof typeof OVERVIEW_CARD_IDS];

export type OverviewCardConfig = {
  readonly id: OverviewCardId;
  readonly allowedRoles: readonly StaffRoleName[];
  /** False until the card has a real data source. Nothing is shown for an unavailable card. */
  readonly isAvailable: boolean;
};

// Department heads are left out: attendance is a church-wide headcount, and the PRD limits their
// view to their own department, which this card cannot show.
const ATTENDANCE_CARD_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "usher",
];

export const OVERVIEW_CARDS: readonly OverviewCardConfig[] = [
  {
    // Ushers, the treasurer and the content editor read no member, so their numbers would all be zero.
    id: OVERVIEW_CARD_IDS.memberStatistics,
    allowedRoles: MEMBER_LIST_ROLES,
    isAvailable: true,
  },
  {
    id: OVERVIEW_CARD_IDS.lastSundayAttendance,
    allowedRoles: ATTENDANCE_CARD_ROLES,
    isAvailable: true,
  },
  {
    id: OVERVIEW_CARD_IDS.overdueFollowUps,
    allowedRoles: VISITOR_CARE_ROLES,
    isAvailable: true,
  },
  {
    id: OVERVIEW_CARD_IDS.monthToDateGiving,
    allowedRoles: FINANCE_ROLES,
    isAvailable: false,
  },
];

/** How many groups one chart reads in one request: the page size of listMemberGroupCounts. */
export const MEMBER_GROUP_PAGE_SIZE = 100;

/** A chart shows at most this many named groups; the smaller ones fold into one "Other" bar. */
export const MAX_NAMED_CHART_BARS = 8;

export type MemberStatCardConfig = {
  readonly id: keyof MemberCounts;
  readonly label: string;
  /** A short line under the number, or null for none. */
  readonly caption: string | null;
  /** True when the caption names the counted month instead. */
  readonly showsMonth: boolean;
};

export const MEMBER_STAT_CARDS: readonly MemberStatCardConfig[] = [
  {
    id: "totalCount",
    label: OVERVIEW_COPY.memberStatistics.totalMembers,
    caption: OVERVIEW_COPY.memberStatistics.totalMembersCaption,
    showsMonth: false,
  },
  {
    id: "activeCount",
    label: OVERVIEW_COPY.memberStatistics.activeMembers,
    caption: null,
    showsMonth: false,
  },
  {
    id: "visitorCount",
    label: OVERVIEW_COPY.memberStatistics.visitors,
    caption: OVERVIEW_COPY.memberStatistics.visitorsCaption,
    showsMonth: false,
  },
  {
    id: "newMemberCount",
    label: OVERVIEW_COPY.memberStatistics.newMembers,
    caption: null,
    showsMonth: true,
  },
  {
    id: "newVisitorCount",
    label: OVERVIEW_COPY.memberStatistics.newVisitors,
    caption: null,
    showsMonth: true,
  },
];

export type MemberChartConfig = {
  readonly id: MemberChartId;
  readonly title: string;
  /** A one-line note under the title, or null for none. */
  readonly note: string | null;
  /** The bar label for the people with no group in this chart. */
  readonly unassignedLabel: string;
  /** Gender is stored in lower case free text, so its names are shown with a capital first letter. */
  readonly capitalisesNames: boolean;
};

export const MEMBER_CHARTS: Readonly<Record<MemberChartId, MemberChartConfig>> = {
  area: {
    id: "area",
    title: OVERVIEW_COPY.memberCharts.areaTitle,
    note: null,
    unassignedLabel: OVERVIEW_COPY.memberCharts.areaUnassigned,
    capitalisesNames: false,
  },
  department: {
    id: "department",
    title: OVERVIEW_COPY.memberCharts.departmentTitle,
    note: OVERVIEW_COPY.memberCharts.departmentNote,
    unassignedLabel: OVERVIEW_COPY.memberCharts.departmentUnassigned,
    capitalisesNames: false,
  },
  gender: {
    id: "gender",
    title: OVERVIEW_COPY.memberCharts.genderTitle,
    note: null,
    unassignedLabel: OVERVIEW_COPY.memberCharts.genderUnassigned,
    capitalisesNames: true,
  },
};

/** The order the charts appear in on the Dashboard. */
export const MEMBER_CHART_ORDER: readonly MemberChartId[] = ["area", "department", "gender"];

export const QUICK_ACTIONS: readonly RoleGatedLink[] = [
  {
    id: "recordAttendance",
    label: OVERVIEW_COPY.quickActions.recordAttendance,
    href: ROUTES.attendance,
    isAvailable: true,
    allowedRoles: ATTENDANCE_RECORD_ROLES,
  },
  {
    id: "recordOffering",
    label: OVERVIEW_COPY.quickActions.recordOffering,
    href: ROUTES.finance,
    isAvailable: false,
    allowedRoles: ["treasurer"],
  },
  {
    id: "addMember",
    label: OVERVIEW_COPY.quickActions.addMember,
    href: ROUTES.membersNew,
    isAvailable: true,
    allowedRoles: ["super_admin", "secretary"],
  },
];
