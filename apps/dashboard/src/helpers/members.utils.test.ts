import { describe, expect, it } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListQuery } from "@core/types/members.types";
import { buildMemberNode, FAKE_CHOIR_ID, FAKE_NORTH_AREA_ID } from "@test/member-list-fakes";

import {
  areFiltersEqual,
  buildMemberListHref,
  describeShownRows,
  firstPageQuery,
  firstRowNumberOf,
  formatAuxiliaries,
  hasActiveFilters,
  nextPageQuery,
  parseMemberListFilters,
  parseMemberListQuery,
  previousPageQuery,
  toListMembersVariables,
  toMemberListRow,
  toUrlSearchParams,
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
  cursors: ["first-end", "second-end"],
};

describe("toUrlSearchParams", () => {
  it("should keep single values and every value of a repeated key", () => {
    const params = toUrlSearchParams({ q: "ama", after: ["one", "two"], area: undefined });

    expect(params.get("q")).toBe("ama");
    expect(params.getAll("after")).toEqual(["one", "two"]);
    expect(params.has("area")).toBe(false);
  });
});

describe("parseMemberListQuery", () => {
  it("should read the search, every filter and the cursors in order", () => {
    const params = new URLSearchParams(
      `q=%20024%201%20&status=visitor&department=${FAKE_CHOIR_ID}&area=${FAKE_NORTH_AREA_ID}&archived=true&after=first-end&after=second-end`,
    );

    expect(parseMemberListQuery(params, CAN_SEE_ARCHIVED)).toEqual(FILTERED_QUERY);
  });

  it("should give the first page with no filters for an empty address", () => {
    expect(parseMemberListQuery(new URLSearchParams(), CAN_SEE_ARCHIVED)).toEqual({
      filters: EMPTY_MEMBER_LIST_FILTERS,
      cursors: [],
    });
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

  it("should skip empty cursors", () => {
    const params = new URLSearchParams("after=&after=real");

    expect(parseMemberListQuery(params, CAN_SEE_ARCHIVED).cursors).toEqual(["real"]);
  });
});

describe("buildMemberListHref", () => {
  it("should give the bare route for the first page with no filters", () => {
    expect(buildMemberListHref({ filters: EMPTY_MEMBER_LIST_FILTERS, cursors: [] })).toBe(
      "/members",
    );
  });

  it("should write the parameters in a fixed order with repeated cursors", () => {
    expect(buildMemberListHref(FILTERED_QUERY)).toBe(
      `/members?q=024+1&status=visitor&department=${FAKE_CHOIR_ID}&area=${FAKE_NORTH_AREA_ID}&archived=true&after=first-end&after=second-end`,
    );
  });

  it("should round-trip through the parser", () => {
    const href = buildMemberListHref(FILTERED_QUERY);
    const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));

    expect(parseMemberListQuery(params, CAN_SEE_ARCHIVED)).toEqual(FILTERED_QUERY);
  });

  it("should keep cursor characters safe in the address", () => {
    const href = buildMemberListHref({
      filters: EMPTY_MEMBER_LIST_FILTERS,
      cursors: ["WyJhIl0+/="],
    });
    const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));

    expect(params.getAll("after")).toEqual(["WyJhIl0+/="]);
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
  it("should add the end cursor for the next page and drop the last for the previous", () => {
    const next = nextPageQuery(FILTERED_QUERY, "third-end");

    expect(next.cursors).toEqual(["first-end", "second-end", "third-end"]);
    expect(previousPageQuery(next)).toEqual(FILTERED_QUERY);
    expect(firstPageQuery(next)).toEqual({ ...FILTERED_QUERY, cursors: [] });
  });

  it("should number the first row of each page after the full pages before it", () => {
    expect(firstRowNumberOf({ ...FILTERED_QUERY, cursors: [] })).toBe(1);
    expect(firstRowNumberOf(FILTERED_QUERY)).toBe(61);
  });

  it("should send null for an empty search and the last cursor as after", () => {
    expect(toListMembersVariables({ filters: EMPTY_MEMBER_LIST_FILTERS, cursors: [] })).toEqual({
      search: null,
      status: null,
      departmentId: null,
      areaId: null,
      includeArchived: false,
      first: 30,
      after: null,
    });
    expect(toListMembersVariables(FILTERED_QUERY)).toMatchObject({
      search: "024 1",
      includeArchived: true,
      after: "second-end",
    });
  });
});

describe("toMemberListRow", () => {
  it("should map an API row to the sheet columns", () => {
    expect(toMemberListRow(buildMemberNode(), 7)).toEqual({
      id: "40000000-0000-4000-8000-000000000101",
      rowNumber: 7,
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
      1,
    );

    expect(row).toMatchObject({ areaName: null, auxiliaries: [], isArchived: true });
    expect(
      toMemberListRow(buildMemberNode({ memberDepartmentsCollection: null }), 1).auxiliaries,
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
  it("should give the total on a single page", () => {
    expect(describeShownRows({ firstRow: 1, rowCount: 12, hasNextPage: false })).toBe(
      "12 people found",
    );
    expect(describeShownRows({ firstRow: 1, rowCount: 1, hasNextPage: false })).toBe(
      "1 person found",
    );
  });

  it("should give the range while more pages follow", () => {
    expect(describeShownRows({ firstRow: 31, rowCount: 30, hasNextPage: true })).toBe(
      "Showing 31 to 60",
    );
  });

  it("should give the range and the total on the last of several pages", () => {
    expect(describeShownRows({ firstRow: 31, rowCount: 15, hasNextPage: false })).toBe(
      "Showing 31 to 45 of 45",
    );
  });
});
