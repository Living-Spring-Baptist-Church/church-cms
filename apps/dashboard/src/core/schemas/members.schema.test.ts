import { describe, expect, it } from "vitest";

import { EMPTY_MEMBER_FORM } from "@helpers/member-form.utils";
import { FAKE_DEPARTMENT_ID, FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  archiveMemberSchema,
  memberDuplicateCheckSchema,
  memberFormSchema,
  restoreMemberSchema,
  saveMemberSchema,
} from "./members.schema";

const VALID_FORM = {
  ...EMPTY_MEMBER_FORM,
  firstName: " Abena ",
  lastName: "Quaye",
  consentGiven: true,
};

function firstIssueFor(input: unknown, field: string): string | undefined {
  const parsed = memberFormSchema.safeParse(input);
  return parsed.success
    ? undefined
    : parsed.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe("memberFormSchema", () => {
  it("should trim names and turn every blank optional field into null", () => {
    const parsed = memberFormSchema.parse(VALID_FORM);

    expect(parsed).toMatchObject({
      firstName: "Abena",
      phone: null,
      email: null,
      dateOfBirth: null,
      gender: null,
      householdId: null,
      membershipNumber: null,
      departmentIds: [],
      status: "active",
    });
  });

  it.each([
    ["024 123 4567", "+233241234567"],
    ["(024) 123-4567", "+233241234567"],
    ["+233 24 123 4567", "+233241234567"],
    ["00233241234567", "+233241234567"],
  ])("should store the phone %s as %s", (typedPhone, storedPhone) => {
    expect(memberFormSchema.parse({ ...VALID_FORM, phone: typedPhone }).phone).toBe(storedPhone);
  });

  it("should refuse a phone that is not a Ghana number", () => {
    expect(firstIssueFor({ ...VALID_FORM, phone: "+44 20 7946 0958" }, "phone")).toBe(
      "Enter a Ghana number, for example 024 123 4567.",
    );
  });

  it("should parse its own output again, as the server action does", () => {
    const parsed = memberFormSchema.parse({
      ...VALID_FORM,
      phone: "024 123 4567",
      departmentIds: [FAKE_DEPARTMENT_ID],
    });

    expect(memberFormSchema.parse(parsed)).toEqual(parsed);
  });

  it("should require consent on every save", () => {
    expect(firstIssueFor({ ...VALID_FORM, consentGiven: false }, "consentGiven")).toBe(
      "Record their consent before saving.",
    );
  });

  it("should require both names", () => {
    expect(firstIssueFor({ ...VALID_FORM, firstName: "  " }, "firstName")).toBe(
      "Enter their first name.",
    );
    expect(firstIssueFor({ ...VALID_FORM, lastName: "" }, "lastName")).toBe(
      "Enter their last name.",
    );
  });

  it("should refuse a malformed email, a future birthday and a bad membership number", () => {
    expect(firstIssueFor({ ...VALID_FORM, email: "not-an-email" }, "email")).toBe(
      "Enter a valid email address.",
    );
    expect(firstIssueFor({ ...VALID_FORM, dateOfBirth: "2999-01-01" }, "dateOfBirth")).toBe(
      "The date of birth cannot be in the future.",
    );
    expect(firstIssueFor({ ...VALID_FORM, membershipNumber: "LS 01" }, "membershipNumber")).toBe(
      "Use up to 20 letters, digits, / or -.",
    );
  });

  it("should accept one ticked department as a single value or none as false", () => {
    expect(
      memberFormSchema.parse({ ...VALID_FORM, departmentIds: FAKE_DEPARTMENT_ID }).departmentIds,
    ).toEqual([FAKE_DEPARTMENT_ID]);
    expect(memberFormSchema.parse({ ...VALID_FORM, departmentIds: false }).departmentIds).toEqual(
      [],
    );
  });

  it("should refuse an unknown status", () => {
    expect(firstIssueFor({ ...VALID_FORM, status: "lapsed" }, "status")).toBe("Choose a status.");
  });
});

describe("saveMemberSchema", () => {
  it("should accept a new member and an edit, and refuse a malformed id", () => {
    expect(saveMemberSchema.safeParse({ memberId: null, member: VALID_FORM }).success).toBe(true);
    expect(
      saveMemberSchema.safeParse({ memberId: FAKE_MEMBER_ID, member: VALID_FORM }).success,
    ).toBe(true);
    expect(saveMemberSchema.safeParse({ memberId: "42", member: VALID_FORM }).success).toBe(false);
  });
});

describe("memberDuplicateCheckSchema", () => {
  it("should normalise the phone it compares", () => {
    const parsed = memberDuplicateCheckSchema.parse({
      firstName: "Abena",
      lastName: "Quaye",
      dateOfBirth: null,
      phone: "024 123 4567",
      excludeMemberId: null,
    });

    expect(parsed.phone).toBe("+233241234567");
  });
});

describe("archiveMemberSchema", () => {
  it("should trim the reason and require one of at most 500 characters", () => {
    expect(archiveMemberSchema.parse({ memberId: FAKE_MEMBER_ID, reason: " Moved " }).reason).toBe(
      "Moved",
    );
    const blank = archiveMemberSchema.safeParse({ memberId: FAKE_MEMBER_ID, reason: "   " });
    expect(blank.error?.issues[0]?.message).toBe("Enter a reason.");
    const tooLong = archiveMemberSchema.safeParse({
      memberId: FAKE_MEMBER_ID,
      reason: "x".repeat(501),
    });
    expect(tooLong.error?.issues[0]?.message).toBe("Keep the reason to 500 characters or fewer.");
  });
});

describe("restoreMemberSchema", () => {
  it("should need a well formed member id", () => {
    expect(restoreMemberSchema.safeParse({ memberId: FAKE_MEMBER_ID }).success).toBe(true);
    expect(restoreMemberSchema.safeParse({ memberId: "nope" }).success).toBe(false);
  });
});
