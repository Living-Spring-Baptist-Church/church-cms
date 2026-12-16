import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import { convertVisitorSchema, createVisitorSchema, saveFollowUpSchema } from "./visitors.schema";

const TODAY = new Date("2026-12-16T10:00:00Z");
const VISITOR = {
  firstName: " Yaw ",
  lastName: "Ofori",
  phone: "024 000 0950",
  firstVisitOn: "",
  howHeard: "",
  consentGiven: true,
};
const FOLLOW_UP = {
  followupId: null,
  memberId: FAKE_MEMBER_ID,
  status: "pending",
  assignedTo: "",
  dueOn: "",
  notes: "",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createVisitorSchema", () => {
  it("should trim names, store the phone as +233 and turn empty optional fields into null", () => {
    expect(createVisitorSchema.parse(VISITOR)).toEqual({
      firstName: "Yaw",
      lastName: "Ofori",
      phone: "+233240000950",
      firstVisitOn: null,
      howHeard: null,
      consentGiven: true,
    });
  });

  it("should refuse a missing consent, a bad phone and a first visit in the future", () => {
    const parsed = createVisitorSchema.safeParse({
      ...VISITOR,
      phone: "12345",
      firstVisitOn: "2026-12-17",
      consentGiven: false,
    });

    expect(parsed.success).toBe(false);
    const messages = parsed.error?.issues.map((issue) => issue.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        "Record their consent before saving.",
        "Enter a Ghana number, for example 024 123 4567.",
        "The date cannot be in the future.",
      ]),
    );
  });

  it("should accept how they heard at 200 characters and refuse 201", () => {
    expect(createVisitorSchema.safeParse({ ...VISITOR, howHeard: "a".repeat(200) }).success).toBe(
      true,
    );
    expect(createVisitorSchema.safeParse({ ...VISITOR, howHeard: "a".repeat(201) }).success).toBe(
      false,
    );
  });
});

describe("convertVisitorSchema", () => {
  it("should accept today and leave an empty join date as null for the database default", () => {
    expect(
      convertVisitorSchema.parse({ memberId: FAKE_MEMBER_ID, joinedOn: "2026-12-16" }),
    ).toEqual({ memberId: FAKE_MEMBER_ID, joinedOn: "2026-12-16" });
    expect(convertVisitorSchema.parse({ memberId: FAKE_MEMBER_ID, joinedOn: "" }).joinedOn).toBe(
      null,
    );
  });

  it("should refuse a join date in the future and a malformed id", () => {
    expect(
      convertVisitorSchema.safeParse({ memberId: FAKE_MEMBER_ID, joinedOn: "2027-01-01" }).success,
    ).toBe(false);
    expect(convertVisitorSchema.safeParse({ memberId: "nope", joinedOn: "" }).success).toBe(false);
  });
});

describe("saveFollowUpSchema", () => {
  it("should turn empty fields into null", () => {
    expect(saveFollowUpSchema.parse(FOLLOW_UP)).toEqual({
      ...FOLLOW_UP,
      assignedTo: null,
      dueOn: null,
      notes: null,
    });
  });

  it("should refuse an unknown status and notes over 500 characters", () => {
    expect(saveFollowUpSchema.safeParse({ ...FOLLOW_UP, status: "lost" }).success).toBe(false);
    expect(saveFollowUpSchema.safeParse({ ...FOLLOW_UP, notes: "a".repeat(501) }).success).toBe(
      false,
    );
  });
});
