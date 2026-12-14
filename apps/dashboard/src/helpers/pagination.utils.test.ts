import { describe, expect, it } from "vitest";

import {
  clampPageSize,
  lastPageNumber,
  pageOffset,
  pageRowRange,
  parsePageNumber,
} from "./pagination.utils";

const ALLOWED_SIZES = [10, 20, 30] as const;
const DEFAULT_SIZE = 10;
const MAX_PAGE = 100_000;

describe("parsePageNumber", () => {
  it("should read a whole page number", () => {
    expect(parsePageNumber("3", MAX_PAGE)).toBe(3);
    expect(parsePageNumber(" 007 ", MAX_PAGE)).toBe(7);
  });

  it.each([null, "", "0", "-2", "2.5", "two", "1e3", "3abc"])(
    "should give page 1 for %s",
    (rawPage) => {
      expect(parsePageNumber(rawPage, MAX_PAGE)).toBe(1);
    },
  );

  it("should cap a huge page number so the offset stays a valid Int", () => {
    expect(parsePageNumber("99999999999999999999", MAX_PAGE)).toBe(MAX_PAGE);
  });
});

describe("clampPageSize", () => {
  it("should keep an allowed size", () => {
    expect(clampPageSize("20", ALLOWED_SIZES, DEFAULT_SIZE)).toBe(20);
  });

  it.each([
    ["1", 10],
    ["14", 10],
    ["16", 20],
    ["26", 30],
    ["500", 30],
    ["-40", 10],
    ["22.5", 20],
  ])("should move %s to the nearest allowed size, %i", (rawPageSize, expectedSize) => {
    expect(clampPageSize(rawPageSize, ALLOWED_SIZES, DEFAULT_SIZE)).toBe(expectedSize);
  });

  it("should pick the smaller size when two are equally near", () => {
    expect(clampPageSize("25", ALLOWED_SIZES, DEFAULT_SIZE)).toBe(20);
  });

  it.each([null, "", "  ", "lots", "Infinity"])(
    "should fall back to the default for %s",
    (rawPageSize) => {
      expect(clampPageSize(rawPageSize, ALLOWED_SIZES, DEFAULT_SIZE)).toBe(DEFAULT_SIZE);
    },
  );
});

describe("pageOffset", () => {
  it("should skip the full pages before this one", () => {
    expect(pageOffset(1, 10)).toBe(0);
    expect(pageOffset(3, 10)).toBe(20);
    expect(pageOffset(2, 30)).toBe(30);
  });
});

describe("lastPageNumber", () => {
  it("should count a partly filled last page", () => {
    expect(lastPageNumber(41, 10)).toBe(5);
    expect(lastPageNumber(40, 10)).toBe(4);
    expect(lastPageNumber(41, 30)).toBe(2);
  });

  it("should keep page 1 for an empty list, where the empty state shows", () => {
    expect(lastPageNumber(0, 10)).toBe(1);
  });
});

describe("pageRowRange", () => {
  it("should give the first and last row of a full page", () => {
    expect(pageRowRange({ page: 2, pageSize: 10, rowCount: 10, totalCount: 41 })).toEqual({
      firstRow: 11,
      lastRow: 20,
      totalCount: 41,
    });
  });

  it("should stop at the last row on a partly filled last page", () => {
    expect(pageRowRange({ page: 5, pageSize: 10, rowCount: 1, totalCount: 41 })).toEqual({
      firstRow: 41,
      lastRow: 41,
      totalCount: 41,
    });
  });
});
