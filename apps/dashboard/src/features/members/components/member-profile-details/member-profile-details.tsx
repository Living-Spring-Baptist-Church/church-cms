import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_GENDER_OPTIONS, MEMBER_MARITAL_STATUS_OPTIONS } from "@core/data/members.data";
import type { MemberProfile } from "@core/types/members.types";
import {
  MemberDetailList,
  type MemberDetail,
} from "@features/members/components/member-detail-list/member-detail-list";
import { MemberFieldValue } from "@features/members/components/member-field-value/member-field-value";
import { MemberStatusLabel } from "@features/members/components/member-status-label/member-status-label";
import { formatCalendarDate, formatLongDate } from "@helpers/date.utils";
import { labelForStoredAnswer } from "@helpers/member-profile.utils";
import { formatAuxiliaries } from "@helpers/members.utils";

type MemberProfileDetailsProps = {
  profile: MemberProfile;
  /** The church time zone for the consent date. */
  timeZone: string;
};

function calendarDateOrNull(isoDate: string | null): string | null {
  return isoDate === null ? null : formatCalendarDate(isoDate);
}

function describeDateOfBirth(profile: MemberProfile): string | null {
  if (profile.dateOfBirth === null && profile.adultConfirmed) {
    return MEMBERS_COPY.profile.adultConfirmed;
  }
  return calendarDateOrNull(profile.dateOfBirth);
}

function describePerson(profile: MemberProfile, timeZone: string): readonly MemberDetail[] {
  const { fields, profile: copy } = MEMBERS_COPY;
  const consentRecordedOn =
    profile.consentRecordedAt === null
      ? null
      : formatLongDate(new Date(profile.consentRecordedAt), timeZone);
  const textDetails: readonly (readonly [string, string, string | null])[] = [
    ["phone", fields.phone, profile.phone],
    ["email", fields.email, profile.email],
    ["dateOfBirth", fields.dateOfBirth, describeDateOfBirth(profile)],
    ["gender", fields.gender, labelForStoredAnswer(MEMBER_GENDER_OPTIONS, profile.gender)],
    [
      "maritalStatus",
      fields.maritalStatus,
      labelForStoredAnswer(MEMBER_MARITAL_STATUS_OPTIONS, profile.maritalStatus),
    ],
    ["membershipNumber", fields.membershipNumber, profile.membershipNumber],
    ["joinedOn", fields.joinedOn, calendarDateOrNull(profile.joinedOn)],
    ["firstVisitOn", fields.firstVisitOn, calendarDateOrNull(profile.firstVisitOn)],
    ["howHeard", fields.howHeard, profile.howHeard],
    ["sms", fields.sms, profile.smsOptOut ? copy.smsOptedOut : copy.smsAllowed],
    ["consent", fields.consent, consentRecordedOn],
  ];
  return [
    {
      id: "status",
      label: fields.status,
      content: <MemberStatusLabel status={profile.status} isArchived={profile.isArchived} />,
    },
    ...textDetails.map(([id, label, shownValue]) => ({
      id,
      label,
      content: <MemberFieldValue value={shownValue} />,
    })),
  ];
}

function describeBelonging(profile: MemberProfile): readonly MemberDetail[] {
  const { fields, profile: copy } = MEMBERS_COPY;
  const departmentNames = profile.departments.map((department) => department.name);
  return [
    {
      id: "household",
      label: fields.household,
      content: profile.household?.name ?? (
        <span className="text-muted-foreground">{copy.noHousehold}</span>
      ),
    },
    {
      id: "address",
      label: fields.address,
      content: <MemberFieldValue value={profile.household?.address ?? null} />,
    },
    {
      id: "area",
      label: fields.area,
      content: <MemberFieldValue value={profile.area?.name ?? null} />,
    },
    {
      id: "departments",
      label: fields.departments,
      content:
        departmentNames.length === 0 ? (
          <span className="text-muted-foreground">{copy.noDepartments}</span>
        ) : (
          formatAuxiliaries(departmentNames)
        ),
    },
  ];
}

/** MEM-01 profile: the person's details, then their household (with the address), area and departments. */
export function MemberProfileDetails({ profile, timeZone }: MemberProfileDetailsProps) {
  const sections = [
    {
      id: "details",
      title: MEMBERS_COPY.profile.details,
      details: describePerson(profile, timeZone),
    },
    { id: "household", title: MEMBERS_COPY.profile.household, details: describeBelonging(profile) },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {sections.map((section) => (
        <Card key={section.id}>
          <section aria-labelledby={`member-${section.id}-heading`} className="flex flex-col gap-6">
            <CardHeader>
              <CardTitle as="h2" id={`member-${section.id}-heading`}>
                {section.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MemberDetailList details={section.details} />
            </CardContent>
          </section>
        </Card>
      ))}
    </div>
  );
}
