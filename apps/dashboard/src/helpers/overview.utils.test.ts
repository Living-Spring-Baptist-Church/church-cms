import { describe, expect, it } from "vitest";

import type { MemberGroupCountListFragment } from "@lbc/db/dashboard";

import type { StaffRoleName } from "@core/auth/roles";
import { MEMBER_CHARTS, OVERVIEW_CARD_IDS } from "@core/data/overview.data";
import type { MemberStatistics } from "@core/types/overview.types";

import {
  formatCount,
  hasNoCountedPeople,
  isOverviewCardVisible,
  toMemberChart,
  toMemberCounts,
  toMemberStatistics,
  visibleQuickActions,
} from "./overview.utils";

function actionIdsFor(roles: readonly StaffRoleName[]): readonly string[] {
  return visibleQuickActions(roles).map((action) => action.id);
}

describe("isOverviewCardVisible", () => {
  it.each<StaffRoleName>(["super_admin", "pastor", "secretary", "usher"])(
    "should show last Sunday's attendance to %s",
    (role) => {
      expect(isOverviewCardVisible([role], OVERVIEW_CARD_IDS.lastSundayAttendance)).toBe(true);
    },
  );

  it.each<StaffRoleName>(["treasurer", "department_head", "content_editor"])(
    "should hide last Sunday's attendance from %s",
    (role) => {
      expect(isOverviewCardVisible([role], OVERVIEW_CARD_IDS.lastSundayAttendance)).toBe(false);
    },
  );

  it.each<StaffRoleName>(["super_admin", "pastor", "secretary", "department_head", "area_leader"])(
    "should show the member statistics to %s, who may read members",
    (role) => {
      expect(isOverviewCardVisible([role], OVERVIEW_CARD_IDS.memberStatistics)).toBe(true);
    },
  );

  it.each<StaffRoleName>(["usher", "treasurer", "content_editor"])(
    "should hide the member statistics from %s, who reads no member",
    (role) => {
      expect(isOverviewCardVisible([role], OVERVIEW_CARD_IDS.memberStatistics)).toBe(false);
    },
  );

  it("should show the member statistics when any held role allows it", () => {
    expect(
      isOverviewCardVisible(["usher", "area_leader"], OVERVIEW_CARD_IDS.memberStatistics),
    ).toBe(true);
  });

  it("should hide month-to-date giving from every role until finance has a data source", () => {
    expect(isOverviewCardVisible(["pastor"], OVERVIEW_CARD_IDS.monthToDateGiving)).toBe(false);
    expect(isOverviewCardVisible(["treasurer"], OVERVIEW_CARD_IDS.monthToDateGiving)).toBe(false);
  });
});

describe("visibleQuickActions", () => {
  it("should offer an usher the record attendance action", () => {
    expect(actionIdsFor(["usher"])).toEqual(["recordAttendance"]);
  });

  it("should offer a treasurer the record offering action", () => {
    expect(actionIdsFor(["treasurer"])).toEqual(["recordOffering"]);
  });

  it("should offer a secretary the attendance and add member actions", () => {
    expect(actionIdsFor(["secretary"])).toEqual(["recordAttendance", "addMember"]);
  });

  it("should offer a pastor no quick action, because the pastor only views", () => {
    expect(actionIdsFor(["pastor"])).toEqual([]);
  });

  it("should offer a department head no quick action", () => {
    expect(actionIdsFor(["department_head"])).toEqual([]);
  });
});

type GroupNode = MemberGroupCountListFragment["edges"][number]["node"];

function groupList(nodes: readonly GroupNode[], hasNextPage = false): MemberGroupCountListFragment {
  return { pageInfo: { hasNextPage }, edges: nodes.map((node) => ({ node })) };
}

function namedGroup(groupName: string, memberCount: number | null): GroupNode {
  return { groupKey: groupName.toLowerCase(), groupName, isUnassigned: false, memberCount };
}

const UNASSIGNED_GROUP: GroupNode = {
  groupKey: "unassigned",
  groupName: null,
  isUnassigned: true,
  memberCount: 9,
};

function labelsOf(list: MemberGroupCountListFragment, chartId: "area" | "gender" = "area") {
  return toMemberChart(list, MEMBER_CHARTS[chartId]).bars.map((bar) => bar.label);
}

describe("toMemberCounts", () => {
  it("should keep every count the API sent", () => {
    const row = {
      monthStartsOn: "2026-12-01",
      totalCount: 120,
      activeCount: 100,
      visitorCount: 14,
      newMemberCount: 3,
      newVisitorCount: 5,
    };

    expect(toMemberCounts(row)).toEqual({
      totalCount: 120,
      activeCount: 100,
      visitorCount: 14,
      newMemberCount: 3,
      newVisitorCount: 5,
    });
  });

  it("should read a null count and a missing row as zero", () => {
    const row = {
      monthStartsOn: null,
      totalCount: 7,
      activeCount: null,
      visitorCount: null,
      newMemberCount: null,
      newVisitorCount: null,
    };

    expect(toMemberCounts(row)).toMatchObject({ totalCount: 7, activeCount: 0, visitorCount: 0 });
    expect(Object.values(toMemberCounts(null))).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("toMemberChart", () => {
  it("should sort the groups largest first and by name when the counts tie", () => {
    const list = groupList([namedGroup("West", 4), namedGroup("North", 10), namedGroup("East", 4)]);

    expect(labelsOf(list)).toEqual(["North", "East", "West"]);
  });

  it("should put the unassigned group last with the chart's own label, even when it is the largest", () => {
    const list = groupList([UNASSIGNED_GROUP, namedGroup("North", 3)]);

    const chart = toMemberChart(list, MEMBER_CHARTS.area);

    expect(chart.bars.map((bar) => [bar.label, bar.kind])).toEqual([
      ["North", "group"],
      ["No area", "unassigned"],
    ]);
  });

  it("should size every bar against the largest bar of the chart", () => {
    const list = groupList([namedGroup("North", 10), namedGroup("East", 5), UNASSIGNED_GROUP]);

    const widths = toMemberChart(list, MEMBER_CHARTS.area).bars.map((bar) => bar.widthPercent);

    expect(widths).toEqual([100, 50, 90]);
  });

  it("should fold the groups past the limit into one Other bar before the unassigned group", () => {
    const groups = Array.from({ length: 11 }, (_, position) =>
      namedGroup(`Area ${String(position + 1).padStart(2, "0")}`, 20 - position),
    );
    const chart = toMemberChart(groupList([...groups, UNASSIGNED_GROUP]), MEMBER_CHARTS.area);

    expect(chart.bars).toHaveLength(10);
    expect(chart.bars.at(-2)).toMatchObject({
      label: "Other groups (3)",
      kind: "other",
      memberCount: 12 + 11 + 10,
    });
    expect(chart.bars.at(-1)).toMatchObject({ kind: "unassigned" });
  });

  it("should not add an Other bar when every group fits", () => {
    const groups = Array.from({ length: 8 }, (_, position) =>
      namedGroup(`Area ${String(position)}`, 5),
    );

    expect(
      toMemberChart(groupList(groups), MEMBER_CHARTS.area).bars.map((bar) => bar.kind),
    ).not.toContain("other");
  });

  it("should leave out groups with no or a null count", () => {
    const list = groupList([
      namedGroup("North", 0),
      namedGroup("East", null),
      namedGroup("West", 2),
    ]);

    expect(labelsOf(list)).toEqual(["West"]);
  });

  it("should capitalise gender names and call missing genders not recorded", () => {
    const list = groupList([namedGroup("female", 6), namedGroup("male", 4), UNASSIGNED_GROUP]);

    expect(labelsOf(list, "gender")).toEqual(["Female", "Male", "Not recorded"]);
  });

  it("should treat a group with no name as unassigned", () => {
    const list = groupList([
      { groupKey: null, groupName: null, isUnassigned: null, memberCount: 2 },
    ]);

    expect(toMemberChart(list, MEMBER_CHARTS.department).bars).toEqual([
      {
        key: "unassigned",
        label: "No auxiliary",
        kind: "unassigned",
        memberCount: 2,
        widthPercent: 100,
      },
    ]);
  });

  it("should return no bars for a null or empty list", () => {
    expect(toMemberChart(null, MEMBER_CHARTS.area)).toEqual({ bars: [], isPartial: false });
    expect(toMemberChart(groupList([]), MEMBER_CHARTS.area).bars).toEqual([]);
  });

  it("should flag a chart whose groups did not fit on one page", () => {
    expect(
      toMemberChart(groupList([namedGroup("North", 1)], true), MEMBER_CHARTS.area).isPartial,
    ).toBe(true);
  });
});

describe("toMemberStatistics", () => {
  it("should map each aliased list to its own chart", () => {
    const statistics = toMemberStatistics({
      getMemberStatistics: null,
      areaCounts: groupList([namedGroup("North", 3)]),
      departmentCounts: groupList([namedGroup("Choir", 2)]),
      genderCounts: groupList([namedGroup("female", 1)]),
    });

    expect(statistics.monthStartsOn).toBeNull();
    expect(statistics.charts.area.bars.map((bar) => bar.label)).toEqual(["North"]);
    expect(statistics.charts.department.bars.map((bar) => bar.label)).toEqual(["Choir"]);
    expect(statistics.charts.gender.bars.map((bar) => bar.label)).toEqual(["Female"]);
  });
});

function statisticsWith(
  counts: Partial<MemberStatistics["counts"]>,
  areaCount = 0,
): MemberStatistics {
  return toMemberStatistics({
    getMemberStatistics: {
      monthStartsOn: "2026-12-01",
      totalCount: 0,
      activeCount: 0,
      visitorCount: 0,
      newMemberCount: 0,
      newVisitorCount: 0,
      ...counts,
    },
    areaCounts: groupList(areaCount === 0 ? [] : [namedGroup("North", areaCount)]),
    departmentCounts: null,
    genderCounts: null,
  });
}

describe("hasNoCountedPeople", () => {
  it("should be true when the role reads no member and no visitor", () => {
    expect(hasNoCountedPeople(statisticsWith({ totalCount: 0, visitorCount: 0 }))).toBe(true);
  });

  it("should be false when the role reads visitors only", () => {
    expect(hasNoCountedPeople(statisticsWith({ totalCount: 0, visitorCount: 2 }))).toBe(false);
  });

  it("should be false when a chart has a group", () => {
    expect(hasNoCountedPeople(statisticsWith({ totalCount: 0, visitorCount: 0 }, 1))).toBe(false);
  });
});

describe("formatCount", () => {
  it("should group thousands with a comma", () => {
    expect(formatCount(1284)).toBe("1,284");
    expect(formatCount(0)).toBe("0");
  });
});
