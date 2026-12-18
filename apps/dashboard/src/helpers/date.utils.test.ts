import { describe, expect, it } from "vitest";

import {
  formatCalendarDate,
  formatLongDate,
  formatMonthYear,
  formatServiceDateTime,
  formatShortDateTime,
  isValidTimeZone,
  partOfDayAt,
  toChurchIsoDate,
} from "./date.utils";

const ACCRA = "Africa/Accra";

describe("formatServiceDateTime", () => {
  it("should show the weekday, date and time of a Sunday service in church time", () => {
    const formatted = formatServiceDateTime("2026-10-25T08:00:00Z", ACCRA);

    expect(formatted).toContain("Sunday");
    expect(formatted).toContain("25 October 2026");
    expect(formatted).toContain("08:00");
  });

  it("should format a timestamp that carries a UTC offset", () => {
    expect(formatServiceDateTime("2026-10-25T08:00:00+00:00", ACCRA)).toContain("25 October 2026");
  });
});

describe("formatLongDate", () => {
  it("should show the weekday and full date in church time", () => {
    const formatted = formatLongDate(new Date("2026-12-01T09:30:00Z"), ACCRA);

    expect(formatted).toContain("Tuesday");
    expect(formatted).toContain("1 December 2026");
  });
});

describe("formatCalendarDate", () => {
  it("should show a birthday as day, month and year without shifting the day", () => {
    expect(formatCalendarDate("1980-04-12")).toBe("12 April 1980");
    expect(formatCalendarDate("2026-01-01")).toBe("1 January 2026");
  });
});

describe("toChurchIsoDate", () => {
  it("should give the calendar date in church time as YYYY-MM-DD", () => {
    expect(toChurchIsoDate(new Date("2026-12-15T23:59:00Z"))).toBe("2026-12-15");
    expect(toChurchIsoDate(new Date("2027-01-01T00:00:00Z"))).toBe("2027-01-01");
  });
});

describe("partOfDayAt", () => {
  it("should greet with morning before noon in church time", () => {
    expect(partOfDayAt(new Date("2026-12-01T00:00:00Z"), ACCRA)).toBe("morning");
    expect(partOfDayAt(new Date("2026-12-01T11:59:00Z"), ACCRA)).toBe("morning");
  });

  it("should greet with afternoon from noon until five", () => {
    expect(partOfDayAt(new Date("2026-12-01T12:00:00Z"), ACCRA)).toBe("afternoon");
    expect(partOfDayAt(new Date("2026-12-01T16:59:00Z"), ACCRA)).toBe("afternoon");
  });

  it("should greet with evening from five until midnight", () => {
    expect(partOfDayAt(new Date("2026-12-01T17:00:00Z"), ACCRA)).toBe("evening");
    expect(partOfDayAt(new Date("2026-12-01T23:59:00Z"), ACCRA)).toBe("evening");
  });
});

describe("formatMonthYear", () => {
  it("should name the month and year of the first day of a month", () => {
    expect(formatMonthYear("2026-12-01")).toBe("December 2026");
  });

  it("should keep the calendar month of a date at the turn of the year", () => {
    expect(formatMonthYear("2027-01-01")).toBe("January 2027");
  });

  it("should return null for a date that cannot be read", () => {
    expect(formatMonthYear("not-a-date")).toBeNull();
  });
});

describe("formatShortDateTime", () => {
  it("should show a short date and the time in church time", () => {
    const formatted = formatShortDateTime("2026-12-01T09:30:00Z", ACCRA);

    expect(formatted).toContain("1 Dec 2026");
    expect(formatted).toContain("09:30");
  });
});

describe("isValidTimeZone", () => {
  it("should accept an IANA time zone name", () => {
    expect(isValidTimeZone("Europe/London")).toBe(true);
  });

  it("should reject an empty or unknown name", () => {
    expect(isValidTimeZone(" ")).toBe(false);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});

describe("configured time zone", () => {
  it("should show the time in the zone it is given", () => {
    expect(formatShortDateTime("2026-12-01T09:30:00Z", "Asia/Dubai")).toContain("13:30");
    expect(partOfDayAt(new Date("2026-12-01T09:00:00Z"), "Asia/Dubai")).toBe("afternoon");
  });
});
