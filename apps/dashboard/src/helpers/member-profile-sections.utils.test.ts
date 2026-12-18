import { describe, expect, it } from "vitest";

import { buildMemberProfile, buildMemberProfileExtras } from "@test/member-profile-fakes";

import {
  describeChurchSections,
  describeContactSections,
  describeOverviewRows,
  type ProfileSection,
  type ProfileTextRow,
} from "./member-profile-sections.utils";

function textOf(rows: readonly ProfileTextRow[], id: string) {
  return rows.find((row) => row.id === id)?.text;
}

function rowsOf(sections: readonly ProfileSection[]) {
  return sections.flatMap((section) => section.rows);
}

describe("describeOverviewRows", () => {
  it("should show the preferred name, work and the main details", () => {
    const rows = describeOverviewRows(
      buildMemberProfile(),
      buildMemberProfileExtras(),
      "Africa/Accra",
    );

    expect(textOf(rows, "preferredName")).toBe("Maame Abena");
    expect(textOf(rows, "phone")).toBe("+233240000901");
    expect(textOf(rows, "occupation")).toBe("Teacher");
    expect(textOf(rows, "gender")).toBe("Female");
  });

  it("should show the consent date in the church time zone", () => {
    const rows = describeOverviewRows(
      buildMemberProfile({ consentRecordedAt: "2026-12-01T22:30:00Z" }),
      null,
      "Asia/Dubai",
    );

    expect(textOf(rows, "consent")).toBe("Wednesday, 2 December 2026");
  });

  it("should say a confirmed adult has no date of birth, and leave missing extras unrecorded", () => {
    const rows = describeOverviewRows(
      buildMemberProfile({ dateOfBirth: null, adultConfirmed: true, consentRecordedAt: null }),
      null,
      "Africa/Accra",
    );

    expect(textOf(rows, "dateOfBirth")).toBe("Confirmed adult, no date of birth");
    expect(textOf(rows, "preferredName")).toBeNull();
    expect(textOf(rows, "consent")).toBeNull();
  });
});

describe("describeContactSections", () => {
  it("should group contact, emergency contact and household", () => {
    const sections = describeContactSections(buildMemberProfile(), buildMemberProfileExtras());

    expect(sections.map((section) => section.title)).toEqual([
      "Contact",
      "Emergency contact",
      "Household and area",
    ]);
    const rows = rowsOf(sections);
    expect(textOf(rows, "preferredContactMethod")).toBe("WhatsApp");
    expect(textOf(rows, "emergencyPhone")).toBe("+233240000903");
    expect(textOf(rows, "address")).toBe("12 Demo Street");
  });

  it("should say when there is no household and SMS is refused", () => {
    const rows = rowsOf(
      describeContactSections(
        buildMemberProfile({ household: null, area: null, smsOptOut: true }),
        null,
      ),
    );

    expect(textOf(rows, "household")).toBe("Not in a household");
    expect(textOf(rows, "area")).toBeNull();
    expect(textOf(rows, "sms")).toBe("Does not want SMS");
  });
});

describe("describeChurchSections", () => {
  it("should show how they joined, their faith journey and service", () => {
    const rows = rowsOf(describeChurchSections(buildMemberProfile(), buildMemberProfileExtras()));

    expect(textOf(rows, "howJoined")).toBe("Baptism");
    expect(textOf(rows, "baptismPlace")).toBe("Demo Baptist Church");
    expect(textOf(rows, "leadershipTitles")).toContain("Deaconess");
    expect(textOf(rows, "departments")).toBe("Choir");
    expect(textOf(rows, "savedOn")).not.toBeNull();
  });

  it("should say there are no departments or titles", () => {
    const rows = rowsOf(describeChurchSections(buildMemberProfile({ departments: [] }), null));

    expect(textOf(rows, "departments")).toBe("No departments");
    expect(textOf(rows, "leadershipTitles")).toBeNull();
    expect(textOf(rows, "joinedOn")).not.toBeNull();
  });
});
