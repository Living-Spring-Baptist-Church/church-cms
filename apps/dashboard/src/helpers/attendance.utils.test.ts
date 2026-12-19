import { describe, expect, it } from "vitest";

import { MAX_HEADCOUNT } from "@core/data/attendance.data";
import { CHURCH_TIME_ZONE } from "@core/data/church.data";
import type { AttendanceCountRecord, ServiceAttendanceSummary } from "@core/types/attendance.types";

import {
  buildAttendanceHref,
  calculateDraftHeadcountTotal,
  calculateHeadcountTotal,
  canEditServiceCount,
  formatServiceOptionLabel,
  isWithinUsherEditWindow,
  mergeSavedCount,
  orderServicesForAttendance,
  parseDraftCount,
  selectDefaultServiceId,
  stepDraftCount,
  toHeadcountDraftValues,
} from "./attendance.utils";

function makeService(id: string, name: string, startsAt: string): ServiceAttendanceSummary {
  return { id, name, type: "sunday", startsAt, count: null };
}

const SAMPLE_COUNT: AttendanceCountRecord = {
  id: "count-1",
  serviceId: "svc-1",
  men: 40,
  women: 60,
  children: 25,
  visitors: 5,
  recordedBy: "staff-1",
  recordedByName: "Demo Usher",
  createdAt: "2026-12-19T10:00:00Z",
  updatedAt: "2026-12-19T10:05:00Z",
};

describe("headcount math helpers", () => {
  it("should sum numeric counts and draft strings safely", () => {
    expect(calculateHeadcountTotal({ men: 10, women: 20, children: 5, visitors: 2 })).toBe(37);
    expect(
      calculateDraftHeadcountTotal({ men: "10", women: "", children: "5", visitors: "abc" }),
    ).toBe(15);
  });

  it("should clamp parsed counts and step deltas between 0 and MAX_HEADCOUNT", () => {
    expect(parseDraftCount("")).toBe(0);
    expect(parseDraftCount("-5")).toBe(0);
    expect(parseDraftCount("999999")).toBe(MAX_HEADCOUNT);
    expect(stepDraftCount("0", -1)).toBe("0");
    expect(stepDraftCount("3", 1)).toBe("4");
    expect(stepDraftCount(String(MAX_HEADCOUNT), 1)).toBe(String(MAX_HEADCOUNT));
  });

  it("should convert a count record or null to draft strings", () => {
    expect(toHeadcountDraftValues(null)).toEqual({
      men: "0",
      women: "0",
      children: "0",
      visitors: "0",
    });
    expect(toHeadcountDraftValues(SAMPLE_COUNT)).toEqual({
      men: "40",
      women: "60",
      children: "25",
      visitors: "5",
    });
  });
});

describe("usher edit window helpers", () => {
  it("should allow today, future, and day 7 past services, and block day 8 past services", () => {
    const todayIsoDate = "2026-12-19";
    expect(
      isWithinUsherEditWindow({
        startsAt: "2026-12-20T08:00:00Z",
        todayIsoDate,
        timeZone: CHURCH_TIME_ZONE,
      }),
    ).toBe(true);
    expect(
      isWithinUsherEditWindow({
        startsAt: "2026-12-12T00:00:00Z",
        todayIsoDate,
        timeZone: CHURCH_TIME_ZONE,
      }),
    ).toBe(true);
    expect(
      isWithinUsherEditWindow({
        startsAt: "2026-12-11T23:59:59Z",
        todayIsoDate,
        timeZone: CHURCH_TIME_ZONE,
      }),
    ).toBe(false);
  });

  it("should let office staff edit outside the window while blocking ushers and viewers", () => {
    const oldStartsAt = "2026-10-04T08:00:00Z";
    const todayIsoDate = "2026-12-19";
    expect(
      canEditServiceCount({
        startsAt: oldStartsAt,
        todayIsoDate,
        timeZone: CHURCH_TIME_ZONE,
        canRecord: true,
        isOfficeStaff: true,
      }),
    ).toBe(true);
    expect(
      canEditServiceCount({
        startsAt: oldStartsAt,
        todayIsoDate,
        timeZone: CHURCH_TIME_ZONE,
        canRecord: true,
        isOfficeStaff: false,
      }),
    ).toBe(false);
    expect(
      canEditServiceCount({
        startsAt: "2026-12-19T08:00:00Z",
        todayIsoDate,
        timeZone: CHURCH_TIME_ZONE,
        canRecord: false,
        isOfficeStaff: false,
      }),
    ).toBe(false);
  });
});

describe("service ordering and default selection", () => {
  const todayIsoDate = "2026-12-19";
  const nowIso = "2026-12-19T09:30:00Z";
  const pastOld = makeService("past-old", "Old Sunday", "2026-10-04T08:00:00Z");
  const pastRecent = makeService("past-recent", "Last Sunday", "2026-12-13T08:00:00Z");
  const todayEarly = makeService("today-1", "First Service", "2026-12-19T08:00:00Z");
  const todayLate = makeService("today-2", "Second Service", "2026-12-19T10:30:00Z");
  const futureSoon = makeService("future-1", "Next Sunday", "2026-12-20T08:00:00Z");
  const futureLater = makeService("future-2", "Following Sunday", "2026-12-27T08:00:00Z");

  it("should order today chronologically, then past newest first, then future soonest first", () => {
    const ordered = orderServicesForAttendance({
      services: [futureLater, pastOld, todayLate, pastRecent, futureSoon, todayEarly],
      todayIsoDate,
      nowIso,
      timeZone: CHURCH_TIME_ZONE,
    });

    expect(ordered.map((service) => service.id)).toEqual([
      "today-1",
      "today-2",
      "past-recent",
      "past-old",
      "future-1",
      "future-2",
    ]);
  });

  it("should prefer the requested service id when it exists", () => {
    const selected = selectDefaultServiceId({
      services: [todayEarly, pastOld],
      requestedServiceId: "past-old",
      todayIsoDate,
      nowIso,
      timeZone: CHURCH_TIME_ZONE,
      isUsherOnly: true,
    });

    expect(selected).toBe("past-old");
  });

  it("should open on the latest started service today, or the earliest if none started", () => {
    expect(
      selectDefaultServiceId({
        services: [pastRecent, todayEarly, todayLate],
        requestedServiceId: null,
        todayIsoDate,
        nowIso,
        timeZone: CHURCH_TIME_ZONE,
        isUsherOnly: true,
      }),
    ).toBe("today-1");
    expect(
      selectDefaultServiceId({
        services: [todayEarly, todayLate],
        requestedServiceId: null,
        todayIsoDate,
        nowIso: "2026-12-19T06:00:00Z",
        timeZone: CHURCH_TIME_ZONE,
        isUsherOnly: true,
      }),
    ).toBe("today-1");
  });

  it("should pick an editable past or upcoming service for an usher when there is no service today", () => {
    expect(
      selectDefaultServiceId({
        services: [pastOld, pastRecent, futureSoon],
        requestedServiceId: null,
        todayIsoDate,
        nowIso,
        timeZone: CHURCH_TIME_ZONE,
        isUsherOnly: true,
      }),
    ).toBe("past-recent");
    expect(
      selectDefaultServiceId({
        services: [pastOld, futureSoon],
        requestedServiceId: null,
        todayIsoDate,
        nowIso,
        timeZone: CHURCH_TIME_ZONE,
        isUsherOnly: true,
      }),
    ).toBe("future-1");
    expect(
      selectDefaultServiceId({
        services: [],
        requestedServiceId: null,
        todayIsoDate,
        nowIso,
        timeZone: CHURCH_TIME_ZONE,
        isUsherOnly: true,
      }),
    ).toBeNull();
  });

  it("should pick the most recent past service for office staff when there is no service today", () => {
    expect(
      selectDefaultServiceId({
        services: [pastOld, futureSoon],
        requestedServiceId: null,
        todayIsoDate,
        nowIso,
        timeZone: CHURCH_TIME_ZONE,
        isUsherOnly: false,
      }),
    ).toBe("past-old");
  });
});

describe("formatting and state helpers", () => {
  it("should prefix today's service label with Today without em dashes", () => {
    const todayService = makeService("svc-1", "Sunday First Service", "2026-12-19T08:00:00Z");
    const otherService = makeService("svc-2", "Harvest Service", "2026-10-25T09:00:00Z");

    const todayLabel = formatServiceOptionLabel({
      service: todayService,
      todayIsoDate: "2026-12-19",
      timeZone: CHURCH_TIME_ZONE,
    });
    const otherLabel = formatServiceOptionLabel({
      service: otherService,
      todayIsoDate: "2026-12-19",
      timeZone: CHURCH_TIME_ZONE,
    });

    expect(todayLabel).toBe("Today, 08:00 - Sunday First Service");
    expect(otherLabel).toContain("Harvest Service");
    expect(otherLabel).not.toContain("\u2014");
  });

  it("should build attendance hrefs and merge saved counts cleanly", () => {
    expect(buildAttendanceHref()).toBe("/attendance");
    expect(buildAttendanceHref("svc 1")).toBe("/attendance?service=svc%201");

    const initial = [
      makeService("svc-1", "First", "2026-12-19T08:00:00Z"),
      makeService("svc-2", "Second", "2026-12-19T10:30:00Z"),
    ];
    const merged = mergeSavedCount(initial, SAMPLE_COUNT);

    expect(merged[0]?.count).toEqual(SAMPLE_COUNT);
    expect(merged[1]?.count).toBeNull();
  });
});
