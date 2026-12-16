import type { MemberGroupCountListFragment, MemberStatisticsQuery } from "@lbc/db/dashboard";

import { filterByRoles, hasRole, type StaffRoleName } from "@core/auth/roles";
import { OVERVIEW_COPY } from "@core/copy/overview.copy";
import { CHURCH_LOCALE } from "@core/data/church.data";
import {
  MAX_NAMED_CHART_BARS,
  MEMBER_CHARTS,
  OVERVIEW_CARDS,
  QUICK_ACTIONS,
  type MemberChartConfig,
  type OverviewCardId,
} from "@core/data/overview.data";
import type {
  MemberChart,
  MemberChartBar,
  MemberCounts,
  MemberStatistics,
} from "@core/types/overview.types";

type MemberStatisticsRow = MemberStatisticsQuery["getMemberStatistics"];
type MemberGroupCountNode = MemberGroupCountListFragment["edges"][number]["node"];
type UnsizedBar = Omit<MemberChartBar, "widthPercent">;

const FULL_WIDTH_PERCENT = 100;
const OTHER_BAR_KEY = "other-groups";
const UNASSIGNED_BAR_KEY = "unassigned";
const countFormat = new Intl.NumberFormat(CHURCH_LOCALE);

/** True when the role may see the card and the card has a data source. Checked before any read. */
export function isOverviewCardVisible(
  heldRoles: readonly StaffRoleName[],
  cardId: OverviewCardId,
): boolean {
  return OVERVIEW_CARDS.some(
    (card) => card.id === cardId && card.isAvailable && hasRole(heldRoles, card.allowedRoles),
  );
}

export function visibleQuickActions(heldRoles: readonly StaffRoleName[]) {
  return filterByRoles(QUICK_ACTIONS, heldRoles);
}

/** Formats a count with thousands separators, for example 1,284. */
export function formatCount(count: number): string {
  return countFormat.format(count);
}

/** The generated fields are nullable, but a count the API did not send means no one was counted. */
function countOf(row: MemberStatisticsRow, field: keyof MemberCounts): number {
  return row?.[field] ?? 0;
}

export function toMemberCounts(row: MemberStatisticsRow): MemberCounts {
  return {
    totalCount: countOf(row, "totalCount"),
    activeCount: countOf(row, "activeCount"),
    visitorCount: countOf(row, "visitorCount"),
    newMemberCount: countOf(row, "newMemberCount"),
    newVisitorCount: countOf(row, "newVisitorCount"),
  };
}

function capitaliseFirstLetter(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function toUnsizedBar(node: MemberGroupCountNode, chart: MemberChartConfig): UnsizedBar {
  const memberCount = node.memberCount ?? 0;
  if (node.isUnassigned === true || node.groupName === null) {
    return {
      key: UNASSIGNED_BAR_KEY,
      label: chart.unassignedLabel,
      kind: "unassigned",
      memberCount,
    };
  }
  const label = chart.capitalisesNames ? capitaliseFirstLetter(node.groupName) : node.groupName;
  return { key: node.groupKey ?? node.groupName, label, kind: "group", memberCount };
}

function compareLargestFirst(first: UnsizedBar, second: UnsizedBar): number {
  return (
    second.memberCount - first.memberCount || first.label.localeCompare(second.label, CHURCH_LOCALE)
  );
}

function sumMembers(bars: readonly UnsizedBar[]): number {
  return bars.reduce((total, bar) => total + bar.memberCount, 0);
}

/** Named groups largest first, the tail past the limit folded into "Other", the unassigned group last. */
function arrangeBars(bars: readonly UnsizedBar[], chart: MemberChartConfig): readonly UnsizedBar[] {
  const counted = bars.filter((bar) => bar.memberCount > 0);
  const named = counted.filter((bar) => bar.kind === "group").sort(compareLargestFirst);
  const folded = named.slice(MAX_NAMED_CHART_BARS);
  const unassignedCount = sumMembers(counted.filter((bar) => bar.kind === "unassigned"));
  const arranged = named.slice(0, MAX_NAMED_CHART_BARS);
  if (folded.length > 0) {
    arranged.push({
      key: OTHER_BAR_KEY,
      label: OVERVIEW_COPY.memberCharts.otherGroups(folded.length),
      kind: "other",
      memberCount: sumMembers(folded),
    });
  }
  if (unassignedCount > 0) {
    arranged.push({
      key: UNASSIGNED_BAR_KEY,
      label: chart.unassignedLabel,
      kind: "unassigned",
      memberCount: unassignedCount,
    });
  }
  return arranged;
}

/** One chart ready to draw: arranged bars, each sized against the largest bar of the chart. */
export function toMemberChart(
  list: MemberGroupCountListFragment | null,
  chart: MemberChartConfig,
): MemberChart {
  const unsizedBars = (list?.edges ?? []).map((edge) => toUnsizedBar(edge.node, chart));
  const arrangedBars = arrangeBars(unsizedBars, chart);
  const largestCount = Math.max(0, ...arrangedBars.map((bar) => bar.memberCount));
  return {
    bars: arrangedBars.map((bar) => ({
      ...bar,
      widthPercent: largestCount === 0 ? 0 : (bar.memberCount / largestCount) * FULL_WIDTH_PERCENT,
    })),
    isPartial: list?.pageInfo.hasNextPage ?? false,
  };
}

export function toMemberStatistics(query: MemberStatisticsQuery): MemberStatistics {
  return {
    monthStartsOn: query.getMemberStatistics?.monthStartsOn ?? null,
    counts: toMemberCounts(query.getMemberStatistics),
    charts: {
      area: toMemberChart(query.areaCounts, MEMBER_CHARTS.area),
      department: toMemberChart(query.departmentCounts, MEMBER_CHARTS.department),
      gender: toMemberChart(query.genderCounts, MEMBER_CHARTS.gender),
    },
  };
}

/** True when the role can read no member and no visitor at all, so every number is zero. */
export function hasNoCountedPeople(statistics: MemberStatistics): boolean {
  const { counts, charts } = statistics;
  const hasNoBars = Object.values(charts).every((chart) => chart.bars.length === 0);
  return counts.totalCount === 0 && counts.visitorCount === 0 && hasNoBars;
}
