import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import { CONTACT_METHOD_OPTIONS, HOW_JOINED_OPTIONS } from "@core/data/member-profile.data";
import { MEMBER_GENDER_OPTIONS, MEMBER_MARITAL_STATUS_OPTIONS } from "@core/data/members.data";
import type { MemberProfileExtras } from "@core/types/member-profile.types";
import type { MemberProfile } from "@core/types/members.types";
import { formatCalendarDate, formatLongDate } from "@helpers/date.utils";
import { labelForStoredAnswer } from "@helpers/member-profile.utils";
import { formatAuxiliaries } from "@helpers/members.utils";

/** One labelled detail as plain text; null shows "Not recorded". */
export type ProfileTextRow = {
  readonly id: string;
  readonly label: string;
  readonly text: string | null;
};

export type ProfileSection = {
  readonly id: string;
  readonly title: string;
  readonly rows: readonly ProfileTextRow[];
};

type RowTuple = readonly [id: string, label: string, text: string | null];

const memberFields = MEMBERS_COPY.fields;
const profileFields = MEMBER_PROFILE_COPY.fields;
const sectionTitles = MEMBER_PROFILE_COPY.sections;

function toRows(tuples: readonly RowTuple[]): readonly ProfileTextRow[] {
  return tuples.map(([id, label, text]) => ({ id, label, text }));
}

function calendarDateOrNull(isoDate: string | null): string | null {
  return isoDate === null ? null : formatCalendarDate(isoDate);
}

function describeDateOfBirth(profile: MemberProfile): string | null {
  if (profile.dateOfBirth === null && profile.adultConfirmed) {
    return MEMBERS_COPY.profile.adultConfirmed;
  }
  return calendarDateOrNull(profile.dateOfBirth);
}

/** Every extra detail blank, for when they could not load: the rows then read "Not recorded". */
export const EMPTY_MEMBER_PROFILE_EXTRAS: MemberProfileExtras = {
  preferredName: null,
  photoPath: null,
  secondPhone: null,
  preferredContactMethod: null,
  occupation: null,
  employer: null,
  nationality: null,
  primaryLanguage: null,
  emergencyContactName: null,
  emergencyContactRelationship: null,
  emergencyContactPhone: null,
  marriedOn: null,
  savedOn: null,
  baptisedOn: null,
  baptismPlace: null,
  howJoined: null,
  leadershipTitles: [],
};

function listOrNull(entries: readonly string[]): string | null {
  return entries.length === 0 ? null : formatAuxiliaries(entries);
}

/** The Overview tab: who the person is, at a glance. The status shows separately, as a label. */
export function describeOverviewRows(
  profile: MemberProfile,
  loadedExtras: MemberProfileExtras | null,
  timeZone: string,
): readonly ProfileTextRow[] {
  const extras = loadedExtras ?? EMPTY_MEMBER_PROFILE_EXTRAS;
  const consentRecordedOn =
    profile.consentRecordedAt === null
      ? null
      : formatLongDate(new Date(profile.consentRecordedAt), timeZone);
  return toRows([
    ["preferredName", profileFields.preferredName, extras.preferredName],
    ["phone", memberFields.phone, profile.phone],
    ["email", memberFields.email, profile.email],
    ["dateOfBirth", memberFields.dateOfBirth, describeDateOfBirth(profile)],
    ["gender", memberFields.gender, labelForStoredAnswer(MEMBER_GENDER_OPTIONS, profile.gender)],
    [
      "maritalStatus",
      memberFields.maritalStatus,
      labelForStoredAnswer(MEMBER_MARITAL_STATUS_OPTIONS, profile.maritalStatus),
    ],
    ["membershipNumber", memberFields.membershipNumber, profile.membershipNumber],
    ["occupation", profileFields.occupation, extras.occupation],
    ["employer", profileFields.employer, extras.employer],
    ["nationality", profileFields.nationality, extras.nationality],
    ["primaryLanguage", profileFields.primaryLanguage, extras.primaryLanguage],
    ["consent", memberFields.consent, consentRecordedOn],
  ]);
}

/** The Contact & family tab: how to reach them, who to call in an emergency, where they live. */
export function describeContactSections(
  profile: MemberProfile,
  loadedExtras: MemberProfileExtras | null,
): readonly ProfileSection[] {
  const extras = loadedExtras ?? EMPTY_MEMBER_PROFILE_EXTRAS;
  const copy = MEMBERS_COPY.profile;
  return [
    {
      id: "contact",
      title: sectionTitles.contact,
      rows: toRows([
        ["phone", memberFields.phone, profile.phone],
        ["secondPhone", profileFields.secondPhone, extras.secondPhone],
        ["email", memberFields.email, profile.email],
        [
          "preferredContactMethod",
          profileFields.preferredContactMethod,
          labelForStoredAnswer(CONTACT_METHOD_OPTIONS, extras.preferredContactMethod),
        ],
        ["sms", memberFields.sms, profile.smsOptOut ? copy.smsOptedOut : copy.smsAllowed],
      ]),
    },
    {
      id: "emergency",
      title: sectionTitles.emergency,
      rows: toRows([
        ["emergencyName", profileFields.emergencyContactName, extras.emergencyContactName],
        [
          "emergencyRelationship",
          profileFields.emergencyContactRelationship,
          extras.emergencyContactRelationship,
        ],
        ["emergencyPhone", profileFields.emergencyContactPhone, extras.emergencyContactPhone],
      ]),
    },
    {
      id: "household",
      title: sectionTitles.household,
      rows: toRows([
        ["household", memberFields.household, profile.household?.name ?? copy.noHousehold],
        ["address", memberFields.address, profile.household?.address ?? null],
        ["area", memberFields.area, profile.area?.name ?? null],
      ]),
    },
  ];
}

/** The Church life tab: membership, faith journey and where they serve. */
export function describeChurchSections(
  profile: MemberProfile,
  loadedExtras: MemberProfileExtras | null,
): readonly ProfileSection[] {
  const extras = loadedExtras ?? EMPTY_MEMBER_PROFILE_EXTRAS;
  const departmentNames = profile.departments.map((department) => department.name);
  return [
    {
      id: "membership",
      title: sectionTitles.membership,
      rows: toRows([
        ["joinedOn", memberFields.joinedOn, calendarDateOrNull(profile.joinedOn)],
        [
          "howJoined",
          profileFields.howJoined,
          labelForStoredAnswer(HOW_JOINED_OPTIONS, extras.howJoined),
        ],
        ["firstVisitOn", memberFields.firstVisitOn, calendarDateOrNull(profile.firstVisitOn)],
        ["howHeard", memberFields.howHeard, profile.howHeard],
      ]),
    },
    {
      id: "faith",
      title: sectionTitles.faith,
      rows: toRows([
        ["savedOn", profileFields.savedOn, calendarDateOrNull(extras.savedOn)],
        ["baptisedOn", profileFields.baptisedOn, calendarDateOrNull(extras.baptisedOn)],
        ["baptismPlace", profileFields.baptismPlace, extras.baptismPlace],
        ["marriedOn", profileFields.marriedOn, calendarDateOrNull(extras.marriedOn)],
      ]),
    },
    {
      id: "service",
      title: sectionTitles.service,
      rows: toRows([
        ["leadershipTitles", profileFields.leadershipTitles, listOrNull(extras.leadershipTitles)],
        [
          "departments",
          memberFields.departments,
          departmentNames.length === 0
            ? MEMBERS_COPY.profile.noDepartments
            : formatAuxiliaries(departmentNames),
        ],
      ]),
    },
  ];
}
