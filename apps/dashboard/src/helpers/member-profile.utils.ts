import type { MemberDuplicatesQuery, MemberProfileQuery } from "@lbc/db/dashboard";
import type { SelectOption } from "@lbc/ui";

import type {
  MemberAttendanceEntry,
  MemberDuplicate,
  MemberProfile,
} from "@core/types/members.types";
import type { DepartmentOption } from "@core/types/staff.types";

type MemberProfileNode = MemberProfileQuery["membersCollection"]["edges"][number]["node"];
type MemberDuplicateNode = NonNullable<
  MemberDuplicatesQuery["listMemberDuplicates"]
>["edges"][number]["node"];

export function fullNameOf(person: {
  readonly firstName: string;
  readonly lastName: string;
}): string {
  return `${person.firstName} ${person.lastName}`;
}

function readDepartments(node: MemberProfileNode): readonly DepartmentOption[] {
  return (node.memberDepartmentsCollection?.edges ?? []).flatMap(({ node: link }) =>
    link.department === null ? [] : [{ id: link.department.id, name: link.department.name }],
  );
}

function readAttendance(node: MemberProfileNode): readonly MemberAttendanceEntry[] {
  return (node.attendanceCheckinsCollection?.edges ?? []).map(({ node: checkin }) => ({
    id: checkin.id,
    checkedInAt: checkin.checkedInAt,
    serviceName: checkin.service?.name ?? null,
  }));
}

/** Maps the MemberProfile query's member to the profile view model. */
export function toMemberProfile(node: MemberProfileNode): MemberProfile {
  return {
    id: node.id,
    firstName: node.firstName,
    lastName: node.lastName,
    fullName: fullNameOf(node),
    phone: node.phone,
    email: node.email,
    dateOfBirth: node.dateOfBirth,
    adultConfirmed: node.adultConfirmed,
    gender: node.gender,
    maritalStatus: node.maritalStatus,
    status: node.status,
    firstVisitOn: node.firstVisitOn,
    howHeard: node.howHeard,
    joinedOn: node.joinedOn,
    smsOptOut: node.smsOptOut,
    consentRecordedAt: node.consentRecordedAt,
    membershipNumber: node.membershipNumber,
    isArchived: node.archivedAt !== null,
    archiveReason: node.archiveReason,
    household: node.household,
    area: node.area,
    departments: readDepartments(node),
    recentAttendance: readAttendance(node),
    isInChildrensMinistry: (node.memberDepartmentsCollection?.edges ?? []).some(
      ({ node: link }) => link.department?.isChildrensMinistry === true,
    ),
  };
}

export function toMemberDuplicate(node: MemberDuplicateNode): MemberDuplicate {
  return {
    id: node.id,
    fullName: fullNameOf(node),
    phone: node.phone,
    dateOfBirth: node.dateOfBirth,
    isArchived: node.archivedAt !== null,
  };
}

/** The label of a stored free text answer when it is one of the usual choices, else the answer as stored. */
export function labelForStoredAnswer(
  choices: readonly SelectOption[],
  storedAnswer: string | null,
): string | null {
  if (storedAnswer === null) {
    return null;
  }
  return choices.find((choice) => choice.value === storedAnswer)?.label ?? storedAnswer;
}
