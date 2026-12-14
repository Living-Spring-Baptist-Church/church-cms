import { describe, expect, it } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListQuery } from "@core/types/members.types";
import {
  buildMemberListRow,
  buildMemberNode,
  FAKE_CHOIR_ID,
  FAKE_NORTH_AREA_ID,
} from "@test/member-list-fakes";

import {
  areFiltersEqual,
  buildMemberListHref,
  describeShownRows,
  findPageOutOfRange,
  firstPageQuery,
  formatAuxiliaries,
  hasActiveFilters,
  memberListPageQuery,
  parseMemberListFilters,
  parseMemberListQuery,
  toListMembersVariables,
  toMemberListRow,
  toUrlSearchParams,
  withUnlistedChoice,
} from "./members.utils";

const CAN_SEE_ARCHIVED = { canSeeArchived: true };
const CANNOT_SEE_ARCHIVED = { canSeeArchived: false };

const FILTERED_QUERY: MemberListQuery = {
  filters: {
    search: "024 1",
    status: "visitor",
    departmentId: FAKE_CHOIR_ID,
    areaId: FAKE_NORTH_AREA_ID,
    includeArchived: true,
  },
  page: 3,
  pageSize: 20,
};

const FIRST_PAGE: MemberListQuery = { filters: EMPTY_MEMBER_LIST_FILTERS, page: 1, pageSize: 10 };

function rowsOf(rowCount: number) {
  return Array.from({ length: rowCount }, (_unused, index) =>
    buildMemberListRow({ id: `member-${String(index)}` }),
  );
}

describe("toUrlSearchParams", () => {
  it("should keep single values and every value of a repeated key", () => {
    const params = toUrlSearchParams({ q: "ama", status: ["one", "two"], area: undefined });

    expect(params.get("q")).toBe("ama");
    expect(params.getAll("status")).toEqual(["one", "two"]);
    expect(params.has("area")).toBe(false);
  });
});

describe("parseMemberListQuery", () => {
  it("should read the search, every filter, the page and the page size", () => {
    const params = new URLSearchParams(
      `q=%20024%201%20&status=visitor&department=${FAKE_CHOIR_ID}&area=${FAKE_NORTH_AREA_ID}&archived=true&page=3&size=20`,
    );

    expect(parseMemberListQuery(params, CAN_SEE_ARCHIVED)).toEqual(FILTERED_QUERY);
  });

  it("should give the first page of 10 with no filters for an empty address", () => {
    expect(parseMemberListQuery(new URLSearchParams(), CAN_SEE_ARCHIVED)).toEqual(FIRST_PAGE);
  });

  it("should clamp a page size that is not offered and read a bad page as page 1", () => {
    const query = parseMemberListQuery(new URLSearchParams("page=-4&size=500"), CAN_SEE_ARCHIVED);

    expect(query).toMatchObject({ page: 1, pageSize: 30 });
    expect(
      parseMemberListQuery(new URLSearchParams("page=abc&size=7"), CAN_SEE_ARCHIVED),
    ).toMatchObject({ page: 1, pageSize: 10 });
  });

  it("should ignore the old after cursor parameter", () => {
    expect(
      parseMemberListQuery(new URLSearchParams("after=not-a-real-cursor"), CAN_SEE_ARCHIVED),
    ).toEqual(FIRST_PAGE);
  });

  it("should drop an unknown status and ids that are not UUIDs", () => {
    const params = new URLSearchParams("status=member&department=choir&area=1%27%20or%201=1");

    expect(parseMemberListFilters(params, CAN_SEE_ARCHIVED)).toEqual(EMPTY_MEMBER_LIST_FILTERS);
  });

  it("should ignore show archived for a role that may not read archived records", () => {
    const params = new URLSearchParams("archived=true");

    expect(parseMemberListFilters(params, CANNOT_SEE_ARCHIVED).includeArchived).toBe(false);
    expect(parseMemberListFilters(params, CAN_SEE_ARCHIVED).includeArchived).toBe(true);
  });

  it("should treat any archived value other than true as off", () => {
    const params = new URLSearchParams("archived=yes");

    expect(parseMemberListFilters(params, CAN_SEE_ARCHIVED).includeArchived).toBe(false);
  });

  it("should cut search text to the length the database accepts", () => {
    const params = new URLSearchParams({ q: "a".repeat(150) });

    expect(parseMemberListFilters(params, CAN_SEE_ARCHIVED).search).toHaveLength(100);
  });
});

describe("buildMemberListHref", () => {
  it("should give the bare route for the first page of the default size with no filters", () => {
    expect(buildMemberListHref(FIRST_PAGE)).toBe("/members");
  });

  it("should write the parameters in a fixed order, page and size last", () => {
    expect(buildMemberListHref(FILTERED_QUERY)).toBe(
      `/members?q=024+1&status=visitor&department=${FAKE_CHOIR_ID}&area=${FAKE_NORTH_AREA_ID}&archived=true&page=3&size=20`,
    );
  });

  it("should leave out page 1 but keep a size that is not the default", () => {
    expect(buildMemberListHref({ ...FIRST_PAGE, pageSize: 30 })).toBe("/members?size=30");
    expect(buildMemberListHref({ ...FIRST_PAGE, page: 2 })).toBe("/members?page=2");
  });

  it("should round-trip through the parser", () => {
    const href = buildMemberListHref(FILTERED_QUERY);
    const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));

    expect(parseMemberListQuery(params, CAN_SEE_ARCHIVED)).toEqual(FILTERED_QUERY);
  });
});

describe("hasActiveFilters and areFiltersEqual", () => {
  it("should see no active filter in the empty filters", () => {
    expect(hasActiveFilters(EMPTY_MEMBER_LIST_FILTERS)).toBe(false);
  });

  it.each([
    { search: "ama" },
    { status: "inactive" as const },
    { departmentId: FAKE_CHOIR_ID },
    { areaId: FAKE_NORTH_AREA_ID },
    { includeArchived: true },
  ])("should see an active filter when %o is set", (change) => {
    expect(hasActiveFilters({ ...EMPTY_MEMBER_LIST_FILTERS, ...change })).toBe(true);
  });

  it("should compare every filter", () => {
    expect(areFiltersEqual(FILTERED_QUERY.filters, { ...FILTERED_QUERY.filters })).toBe(true);
    expect(
      areFiltersEqual(FILTERED_QUERY.filters, { ...FILTERED_QUERY.filters, areaId: null }),
    ).toBe(false);
  });
});

describe("paging", () => {
  it("should move to another page or back to the first, keeping the filters and size", () => {
    expect(memberListPageQuery(FILTERED_QUERY, 5)).toEqual({ ...FILTERED_QUERY, page: 5 });
    expect(firstPageQuery(FILTERED_QUERY)).toEqual({ ...FILTERED_QUERY, page: 1 });
  });

  it("should send the page size as first and the rows before the page as offset, never after", () => {
    expect(toListMembersVariables(FIRST_PAGE)).toEqual({
      search: null,
      status: null,
      departmentId: null,
      areaId: null,
      includeArchived: false,
      first: 10,
      offset: 0,
    });
    const variables = toListMembersVariables(FILTERED_QUERY);
    expect(variables).toMatchObject({
      search: "024 1",
      includeArchived: true,
      first: 20,
      offset: 40,
    });
    expect(variables).not.toHaveProperty("after");
  });

  it("should send a page past the end to the last page", () => {
    expect(findPageOutOfRange({ ...FIRST_PAGE, page: 9 }, 41)).toBe(5);
    expect(findPageOutOfRange({ ...FIRST_PAGE, page: 3, pageSize: 30 }, 41)).toBe(2);
  });

  it("should send any later page of an empty list to page 1", () => {
    expect(findPageOutOfRange({ ...FIRST_PAGE, page: 4 }, 0)).toBe(1);
  });

  it("should leave a page that exists alone, including page 1 of an empty list", () => {
    expect(findPageOutOfRange({ ...FIRST_PAGE, page: 5 }, 41)).toBeNull();
    expect(findPageOutOfRange(FIRST_PAGE, 0)).toBeNull();
  });
});

describe("toMemberListRow", () => {
  it("should map an API row to the sheet columns", () => {
    expect(toMemberListRow(buildMemberNode())).toEqual({
      id: "40000000-0000-4000-8000-000000000101",
      fullName: "Akua Appiah",
      gender: "female",
      phone: "+233240000001",
      membershipNumber: "0001",
      auxiliaries: ["Choir", "WMU"],
      areaName: "North Demo Area",
      status: "active",
      isArchived: false,
    });
  });

  it("should cope with no area, no departments, hidden departments and an archived record", () => {
    const row = toMemberListRow(
      buildMemberNode({
        area: null,
        archivedAt: "2026-01-15T09:00:00+00:00",
        memberDepartmentsCollection: { edges: [{ node: { id: "link", department: null } }] },
      }),
    );

    expect(row).toMatchObject({ areaName: null, auxiliaries: [], isArchived: true });
    expect(
      toMemberListRow(buildMemberNode({ memberDepartmentsCollection: null })).auxiliaries,
    ).toEqual([]);
  });
});

describe("formatAuxiliaries", () => {
  it("should join the auxiliaries with commas", () => {
    expect(formatAuxiliaries(["MENS", "Choir"])).toBe("MENS, Choir");
  });

  it("should say None when the member has no auxiliary", () => {
    expect(formatAuxiliaries([])).toBe("None");
  });
});

describe("describeShownRows", () => {
  it("should give the range and the total of entries", () => {
    expect(describeShownRows(FIRST_PAGE, { rows: rowsOf(10), totalCount: 41 })).toBe(
      "Showing 1 to 10 of 41 entries",
    );
    expect(
      describeShownRows({ ...FIRST_PAGE, page: 2 }, { rows: rowsOf(10), totalCount: 41 }),
    ).toBe("Showing 11 to 20 of 41 entries");
  });

  it("should stop at the last row on the last page", () => {
    expect(describeShownRows({ ...FIRST_PAGE, page: 5 }, { rows: rowsOf(1), totalCount: 41 })).toBe(
      "Showing 41 to 41 of 41 entries",
    );
  });

  it("should say entry for a list of one", () => {
    expect(describeShownRows(FIRST_PAGE, { rows: rowsOf(1), totalCount: 1 })).toBe(
      "Showing 1 to 1 of 1 entry",
    );
  });
});

describe("withUnlistedChoice", () => {
  const CHOICES = [{ value: FAKE_NORTH_AREA_ID, label: "North Demo Area" }];

  it("should keep the choices when nothing is selected or the selection is offered", () => {
    expect(withUnlistedChoice(CHOICES, null, "Area no longer listed")).toBe(CHOICES);
    expect(withUnlistedChoice(CHOICES, FAKE_NORTH_AREA_ID, "Area no longer listed")).toBe(CHOICES);
  });

  it("should add the selected id when it is not offered, so the select shows the real filter", () => {
    expect(withUnlistedChoice(CHOICES, FAKE_CHOIR_ID, "Area no longer listed")).toEqual([
      ...CHOICES,
      { value: FAKE_CHOIR_ID, label: "Area no longer listed" },
    ]);
  });
});
