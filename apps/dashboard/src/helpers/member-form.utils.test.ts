import { describe, expect, it } from "vitest";

import {
  buildMemberFormValues,
  buildMemberProfile,
  FAKE_AREA_ID,
  FAKE_DEPARTMENT_ID,
  FAKE_HOUSEHOLD_ID,
  FAKE_MEMBER_ID,
} from "@test/member-profile-fakes";

import {
  toDuplicateCheck,
  toDuplicateCheckKey,
  toMemberFormDefaults,
  toMemberWriteVariables,
} from "./member-form.utils";

describe("toMemberFormDefaults", () => {
  it("should start the edit form from every stored value with consent unticked", () => {
    const defaults = toMemberFormDefaults(buildMemberProfile());

    expect(defaults).toMatchObject({
      firstName: "Abena",
      phone: "+233240000901",
      householdId: FAKE_HOUSEHOLD_ID,
      areaId: FAKE_AREA_ID,
      membershipNumber: "LS-0901",
      departmentIds: [FAKE_DEPARTMENT_ID],
      firstVisitOn: "",
      consentGiven: false,
    });
  });

  it("should show missing values as empty boxes", () => {
    const defaults = toMemberFormDefaults(
      buildMemberProfile({ phone: null, household: null, area: null, departments: [] }),
    );

    expect(defaults).toMatchObject({ phone: "", householdId: "", areaId: "", departmentIds: [] });
  });
});

describe("toMemberWriteVariables", () => {
  it("should send every field, so updateMember never clears one by leaving it out", () => {
    const variables = toMemberWriteVariables(buildMemberFormValues());

    expect(Object.keys(variables)).toHaveLength(16);
    expect(variables).toMatchObject({
      firstName: "Abena",
      consentGiven: true,
      householdId: FAKE_HOUSEHOLD_ID,
      areaId: null,
      adultConfirmed: false,
    });
  });
});

describe("toDuplicateCheck", () => {
  it("should compare the name, birthday and phone, leaving out the member being edited", () => {
    expect(toDuplicateCheck(buildMemberFormValues(), FAKE_MEMBER_ID)).toEqual({
      firstName: "Abena",
      lastName: "Quaye",
      dateOfBirth: "1985-03-09",
      phone: "+233240000901",
      excludeMemberId: FAKE_MEMBER_ID,
    });
  });
});

describe("toDuplicateCheckKey", () => {
  it("should change only when a compared field changes", () => {
    const key = toDuplicateCheckKey(buildMemberFormValues());

    expect(toDuplicateCheckKey(buildMemberFormValues({ email: "new@example.org" }))).toBe(key);
    expect(toDuplicateCheckKey(buildMemberFormValues({ phone: "+233240000902" }))).not.toBe(key);
  });
});
