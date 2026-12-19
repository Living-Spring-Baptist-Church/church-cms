import { describe, expect, it } from "vitest";

import { MAX_HEADCOUNT } from "@core/data/attendance.data";

import { headcountFormSchema, recordAttendanceCountsSchema } from "./attendance.schema";

const VALID_SERVICE_ID = "b1000000-0000-4000-8000-000000000001";

describe("recordAttendanceCountsSchema", () => {
  it("should accept a valid service id and whole counts within limits", () => {
    const parsed = recordAttendanceCountsSchema.safeParse({
      serviceId: VALID_SERVICE_ID,
      men: 0,
      women: 50,
      children: 20,
      visitors: MAX_HEADCOUNT,
    });

    expect(parsed.success).toBe(true);
  });

  it("should reject an invalid service id", () => {
    const parsed = recordAttendanceCountsSchema.safeParse({
      serviceId: "not-a-uuid",
      men: 1,
      women: 1,
      children: 1,
      visitors: 1,
    });

    expect(parsed.success).toBe(false);
  });

  it("should reject negative, fractional, and over-limit counts", () => {
    for (const badValue of [-1, 1.5, MAX_HEADCOUNT + 1, Number.NaN]) {
      const parsed = recordAttendanceCountsSchema.safeParse({
        serviceId: VALID_SERVICE_ID,
        men: badValue,
        women: 0,
        children: 0,
        visitors: 0,
      });

      expect(parsed.success).toBe(false);
    }
  });
});

describe("headcountFormSchema", () => {
  it("should parse valid string counts into whole numbers", () => {
    const parsed = headcountFormSchema.safeParse({
      men: "42",
      women: "58",
      children: "31",
      visitors: "4",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ men: 42, women: 58, children: 31, visitors: 4 });
    }
  });

  it("should reject empty, negative, decimal, non-numeric, and over-limit strings", () => {
    for (const badDraft of ["", " ", "-3", "4.5", "abc", String(MAX_HEADCOUNT + 1)]) {
      const parsed = headcountFormSchema.safeParse({
        men: badDraft,
        women: "0",
        children: "0",
        visitors: "0",
      });

      expect(parsed.success).toBe(false);
    }
  });
});
