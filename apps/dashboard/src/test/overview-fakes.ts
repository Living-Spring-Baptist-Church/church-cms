import type {
  MemberChart,
  MemberChartBar,
  MemberCounts,
  MemberStatistics,
} from "@core/types/overview.types";

// Invented groups and counts only: they describe no real congregation.
export const FAKE_COUNTS: MemberCounts = {
  totalCount: 1284,
  activeCount: 1100,
  visitorCount: 37,
  newMemberCount: 6,
  newVisitorCount: 9,
};

export const ZERO_COUNTS: MemberCounts = {
  totalCount: 0,
  activeCount: 0,
  visitorCount: 0,
  newMemberCount: 0,
  newVisitorCount: 0,
};

export function buildBar(overrides: Partial<MemberChartBar> = {}): MemberChartBar {
  return {
    key: "north",
    label: "North Demo Area",
    kind: "group",
    memberCount: 40,
    widthPercent: 100,
    ...overrides,
  };
}

export const EMPTY_CHART: MemberChart = { bars: [], isPartial: false };

export const FAKE_AREA_CHART: MemberChart = {
  bars: [
    buildBar(),
    buildBar({ key: "east", label: "East Demo Area", memberCount: 20, widthPercent: 50 }),
    buildBar({
      key: "unassigned",
      label: "No area",
      kind: "unassigned",
      memberCount: 4,
      widthPercent: 10,
    }),
  ],
  isPartial: false,
};

export function buildMemberStatistics(overrides: Partial<MemberStatistics> = {}): MemberStatistics {
  return {
    monthStartsOn: "2026-12-01",
    counts: FAKE_COUNTS,
    charts: { area: FAKE_AREA_CHART, department: EMPTY_CHART, gender: EMPTY_CHART },
    ...overrides,
  };
}
