import { describe, expect, it } from "vitest";

import { buildPageWindow, buildPaginationItems, type PaginationItem } from "./pagination.utils";

const WIDE = 1;
const NARROW = 0;

function describeItems(items: readonly PaginationItem[]): string[] {
  return items.map((item) => {
    const label = item.kind === "page" ? String(item.page) : `...${item.position}`;
    return `${label}:${item.visibility}`;
  });
}

describe("buildPageWindow", () => {
  it("should list every page when they all fit", () => {
    expect(buildPageWindow({ currentPage: 3, pageCount: 5, siblingCount: WIDE })).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(buildPageWindow({ currentPage: 1, pageCount: 7, siblingCount: WIDE })).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  it("should put one gap before the last page near the start", () => {
    expect(buildPageWindow({ currentPage: 2, pageCount: 10, siblingCount: WIDE })).toEqual([
      1,
      2,
      3,
      4,
      5,
      null,
      10,
    ]);
  });

  it("should put one gap after the first page near the end", () => {
    expect(buildPageWindow({ currentPage: 9, pageCount: 10, siblingCount: WIDE })).toEqual([
      1,
      null,
      6,
      7,
      8,
      9,
      10,
    ]);
  });

  it("should put a gap on both sides in the middle", () => {
    expect(buildPageWindow({ currentPage: 5, pageCount: 10, siblingCount: WIDE })).toEqual([
      1,
      null,
      4,
      5,
      6,
      null,
      10,
    ]);
  });

  it("should show the current page alone between the gaps with no siblings", () => {
    expect(buildPageWindow({ currentPage: 5, pageCount: 10, siblingCount: NARROW })).toEqual([
      1,
      null,
      5,
      null,
      10,
    ]);
  });

  it("should treat a current page outside the range as the nearest end", () => {
    expect(buildPageWindow({ currentPage: 40, pageCount: 10, siblingCount: WIDE })).toEqual(
      buildPageWindow({ currentPage: 10, pageCount: 10, siblingCount: WIDE }),
    );
  });
});

describe("buildPaginationItems", () => {
  it("should give nothing when there are no pages", () => {
    expect(buildPaginationItems(1, 0)).toEqual([]);
  });

  it("should give the one page on every screen when everything fits on one page", () => {
    expect(describeItems(buildPaginationItems(1, 1))).toEqual(["1:all"]);
  });

  it("should show every page on every screen when a few pages fit both windows", () => {
    expect(describeItems(buildPaginationItems(2, 5))).toEqual([
      "1:all",
      "2:all",
      "3:all",
      "4:all",
      "5:all",
    ]);
  });

  it("should merge the narrow and wide windows in page order near the start", () => {
    expect(describeItems(buildPaginationItems(3, 10))).toEqual([
      "1:all",
      "...start:narrow",
      "2:wide",
      "3:all",
      "4:wide",
      "5:wide",
      "...end:all",
      "10:all",
    ]);
  });

  it("should show only first, current and last with gaps on narrow screens in the middle", () => {
    const items = buildPaginationItems(50, 100);

    expect(describeItems(items)).toEqual([
      "1:all",
      "...start:all",
      "49:wide",
      "50:all",
      "51:wide",
      "...end:all",
      "100:all",
    ]);
    expect(items.filter((item) => item.visibility !== "wide")).toHaveLength(5);
  });

  it("should keep the gap before the last page on the first page", () => {
    expect(describeItems(buildPaginationItems(1, 8))).toEqual([
      "1:all",
      "2:all",
      "3:all",
      "4:wide",
      "5:wide",
      "...end:all",
      "8:all",
    ]);
  });

  it("should keep the gap after the first page on the last page", () => {
    expect(describeItems(buildPaginationItems(8, 8))).toEqual([
      "1:all",
      "...start:all",
      "4:wide",
      "5:wide",
      "6:all",
      "7:all",
      "8:all",
    ]);
  });
});
