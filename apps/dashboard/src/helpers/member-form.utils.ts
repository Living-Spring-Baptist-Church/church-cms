import type { CreateMemberMutationVariables } from "@lbc/db/dashboard";

import { DEFAULT_NEW_MEMBER_STATUS } from "@core/data/members.data";
import type {
  MemberDuplicateCheckInput,
  MemberFormInput,
  MemberFormValues,
} from "@core/schemas/members.schema";
import type { MemberProfile } from "@core/types/members.types";

/** An empty form for a new member. Consent is never pre-ticked. */
export const EMPTY_MEMBER_FORM: MemberFormInput = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  dateOfBirth: "",
  adultConfirmed: false,
  gender: "",
  maritalStatus: "",
  householdId: "",
  areaId: "",
  membershipNumber: "",
  departmentIds: [],
  firstVisitOn: "",
  joinedOn: "",
  status: DEFAULT_NEW_MEMBER_STATUS,
  smsOptOut: false,
  consentGiven: false,
};

// A form input shows a missing value as an empty box.
function blankIfMissing(storedValue: string | null): string {
  return storedValue ?? "";
}

function idOrBlank(record: { readonly id: string } | null): string {
  return record === null ? "" : record.id;
}

/** The edit form starts from every stored value, so a save never clears a field nobody touched. */
export function toMemberFormDefaults(profile: MemberProfile): MemberFormInput {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    phone: blankIfMissing(profile.phone),
    email: blankIfMissing(profile.email),
    dateOfBirth: blankIfMissing(profile.dateOfBirth),
    adultConfirmed: profile.adultConfirmed,
    gender: blankIfMissing(profile.gender),
    maritalStatus: blankIfMissing(profile.maritalStatus),
    householdId: idOrBlank(profile.household),
    areaId: idOrBlank(profile.area),
    membershipNumber: blankIfMissing(profile.membershipNumber),
    departmentIds: profile.departments.map((department) => department.id),
    firstVisitOn: blankIfMissing(profile.firstVisitOn),
    joinedOn: blankIfMissing(profile.joinedOn),
    status: profile.status,
    smsOptOut: profile.smsOptOut,
    consentGiven: false,
  };
}

/** createMember and updateMember take the same fields: updateMember replaces every one of them. */
export function toMemberWriteVariables(values: MemberFormValues): CreateMemberMutationVariables {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    status: values.status,
    consentGiven: values.consentGiven,
    phone: values.phone,
    email: values.email,
    dateOfBirth: values.dateOfBirth,
    adultConfirmed: values.adultConfirmed,
    gender: values.gender,
    maritalStatus: values.maritalStatus,
    firstVisitOn: values.firstVisitOn,
    joinedOn: values.joinedOn,
    smsOptOut: values.smsOptOut,
    householdId: values.householdId,
    areaId: values.areaId,
    membershipNumber: values.membershipNumber,
  };
}

/** What the duplicate warning compares, leaving out the record being edited. */
export function toDuplicateCheck(
  values: MemberFormValues,
  memberId: string | null,
): MemberDuplicateCheckInput {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    dateOfBirth: values.dateOfBirth,
    phone: values.phone,
    excludeMemberId: memberId,
  };
}

/** Same key, same check: the warning is not repeated until the name, birthday or phone changes. */
export function toDuplicateCheckKey(values: MemberFormValues): string {
  return JSON.stringify([values.firstName, values.lastName, values.dateOfBirth, values.phone]);
}
