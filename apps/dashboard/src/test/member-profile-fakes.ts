import type { MemberProfileQuery } from "@lbc/db/dashboard";

import type { MemberFormValues } from "@core/schemas/members.schema";
import type { MemberProfileExtras } from "@core/types/member-profile.types";
import type { MemberProfile } from "@core/types/members.types";

// Invented people only: these names, numbers and places belong to nobody.
type MemberProfileNode = MemberProfileQuery["membersCollection"]["edges"][number]["node"];

export const FAKE_MEMBER_ID = "40000000-0000-4000-8000-000000000901";
export const FAKE_HOUSEHOLD_ID = "30000000-0000-4000-8000-000000000901";
export const FAKE_AREA_ID = "70000000-0000-4000-8000-000000000901";
export const FAKE_DEPARTMENT_ID = "20000000-0000-4000-8000-000000000901";

export function buildMemberProfileNode(
  overrides: Partial<MemberProfileNode> = {},
): MemberProfileNode {
  return {
    id: FAKE_MEMBER_ID,
    firstName: "Abena",
    lastName: "Quaye",
    phone: "+233240000901",
    email: "abena.quaye@example.org",
    dateOfBirth: "1985-03-09",
    adultConfirmed: false,
    gender: "female",
    maritalStatus: "married",
    status: "active",
    firstVisitOn: null,
    howHeard: null,
    joinedOn: "2015-06-07",
    smsOptOut: false,
    consentRecordedAt: "2026-12-01T09:30:00Z",
    membershipNumber: "LS-0901",
    archivedAt: null,
    archiveReason: null,
    household: { id: FAKE_HOUSEHOLD_ID, name: "Quaye household", address: "12 Demo Street" },
    area: { id: FAKE_AREA_ID, name: "East Demo Area" },
    memberDepartmentsCollection: {
      edges: [
        {
          node: {
            id: "link-1",
            department: { id: FAKE_DEPARTMENT_ID, name: "Choir", isChildrensMinistry: false },
          },
        },
        { node: { id: "link-2", department: null } },
      ],
    },
    attendanceCheckinsCollection: {
      edges: [
        {
          node: {
            id: "checkin-1",
            checkedInAt: "2026-12-13T08:05:00Z",
            service: { id: "service-1", name: "Sunday service", startsAt: "2026-12-13T08:00:00Z" },
          },
        },
      ],
    },
    ...overrides,
  };
}

export function buildMemberProfile(overrides: Partial<MemberProfile> = {}): MemberProfile {
  return {
    id: FAKE_MEMBER_ID,
    firstName: "Abena",
    lastName: "Quaye",
    fullName: "Abena Quaye",
    phone: "+233240000901",
    email: "abena.quaye@example.org",
    dateOfBirth: "1985-03-09",
    adultConfirmed: false,
    gender: "female",
    maritalStatus: "married",
    status: "active",
    firstVisitOn: null,
    howHeard: null,
    joinedOn: "2015-06-07",
    smsOptOut: false,
    consentRecordedAt: "2026-12-01T09:30:00Z",
    membershipNumber: "LS-0901",
    isArchived: false,
    archiveReason: null,
    household: { id: FAKE_HOUSEHOLD_ID, name: "Quaye household", address: "12 Demo Street" },
    area: { id: FAKE_AREA_ID, name: "East Demo Area" },
    departments: [{ id: FAKE_DEPARTMENT_ID, name: "Choir" }],
    recentAttendance: [
      { id: "checkin-1", checkedInAt: "2026-12-13T08:05:00Z", serviceName: "Sunday service" },
    ],
    isInChildrensMinistry: false,
    ...overrides,
  };
}

export function buildMemberFormValues(overrides: Partial<MemberFormValues> = {}): MemberFormValues {
  return {
    firstName: "Abena",
    lastName: "Quaye",
    phone: "+233240000901",
    email: null,
    dateOfBirth: "1985-03-09",
    adultConfirmed: false,
    gender: "female",
    maritalStatus: null,
    householdId: FAKE_HOUSEHOLD_ID,
    areaId: null,
    membershipNumber: null,
    departmentIds: [FAKE_DEPARTMENT_ID],
    firstVisitOn: null,
    joinedOn: null,
    status: "active",
    smsOptOut: false,
    consentGiven: true,
    ...overrides,
  };
}

export function buildMemberProfileExtras(
  overrides: Partial<MemberProfileExtras> = {},
): MemberProfileExtras {
  return {
    preferredName: "Maame Abena",
    photoPath: null,
    secondPhone: "+233200000902",
    preferredContactMethod: "whatsapp",
    occupation: "Teacher",
    employer: "Demo Basic School",
    nationality: "Ghanaian",
    primaryLanguage: "Twi",
    emergencyContactName: "Kofi Quaye",
    emergencyContactRelationship: "Husband",
    emergencyContactPhone: "+233240000903",
    marriedOn: "2010-04-17",
    savedOn: "2001-08-12",
    baptisedOn: "2002-01-06",
    baptismPlace: "Demo Baptist Church",
    howJoined: "baptism",
    leadershipTitles: ["Deaconess", "Choir leader"],
    ...overrides,
  };
}
