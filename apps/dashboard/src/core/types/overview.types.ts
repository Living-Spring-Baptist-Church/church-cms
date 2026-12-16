import type { Result } from "@core/errors/app-error";

export type AttendanceHeadcount = {
  readonly men: number;
  readonly women: number;
  readonly children: number;
  readonly visitors: number;
};

/** The most recent Sunday service on or before now. `headcount` is null until counts are recorded. */
export type LastSundayAttendance = {
  readonly serviceName: string;
  readonly startsAt: string;
  readonly headcount: AttendanceHeadcount | null;
};

/** The number cards of OVR-01. Every count covers only the people the signed-in user may read. */
export type MemberCounts = {
  /** Members are people with status active or inactive. */
  readonly totalCount: number;
  readonly activeCount: number;
  /** Visitors are counted apart from members. */
  readonly visitorCount: number;
  readonly newMemberCount: number;
  /** Visitors whose first visit falls in the current month, church time. */
  readonly newVisitorCount: number;
};

export type MemberChartId = "area" | "department" | "gender";

/** A named group, the folded tail of smaller groups, or the people with no group. */
export type MemberChartBarKind = "group" | "other" | "unassigned";

export type MemberChartBar = {
  readonly key: string;
  readonly label: string;
  readonly kind: MemberChartBarKind;
  readonly memberCount: number;
  /** Bar length as a percentage of the largest bar in the same chart. */
  readonly widthPercent: number;
};

export type MemberChart = {
  /** Named groups largest first, then "Other", then the unassigned group last. */
  readonly bars: readonly MemberChartBar[];
  /** True when the API held more groups than one page, so the smallest are not counted. */
  readonly isPartial: boolean;
};

export type MemberStatistics = {
  /** The first day of the counted month as an ISO date, or null when the API did not say. */
  readonly monthStartsOn: string | null;
  readonly counts: MemberCounts;
  readonly charts: Readonly<Record<MemberChartId, MemberChart>>;
};

/**
 * One result per card the signed-in role may see. A null card was not read at all, because the
 * role has no permission for it, so its data never reaches the page.
 */
export type OverviewData = {
  readonly memberStatistics: Result<MemberStatistics> | null;
  readonly lastSundayAttendance: Result<LastSundayAttendance | null> | null;
  /** MEM-02: follow-ups not done and due before today. */
  readonly overdueFollowUps: Result<number> | null;
};
