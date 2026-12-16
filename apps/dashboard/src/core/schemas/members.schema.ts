import { z } from "zod";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  MEMBER_ARCHIVE_REASON_MAX_LENGTH,
  MEMBER_EMAIL_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
  MEMBER_STATUSES,
  MEMBERSHIP_NUMBER_MAX_LENGTH,
  MEMBERSHIP_NUMBER_PATTERN,
} from "@core/data/members.data";
import { toChurchIsoDate } from "@helpers/date.utils";
import { normaliseGhanaPhone } from "@helpers/phone.utils";

const copy = MEMBERS_COPY.validation;

function blankToNull(typed: string | null): string | null {
  return typed === null || typed === "" ? null : typed;
}

/** An empty input or select becomes null. Null is accepted so parsed values parse again in the action. */
export const optionalTextSchema = z.string().trim().nullable().transform(blankToNull);

export const optionalIdSchema = optionalTextSchema.pipe(z.guid().nullable());

export const optionalDateSchema = optionalTextSchema.pipe(
  z.iso.date({ error: copy.dateInvalid }).nullable(),
);

export function requiredNameSchema(requiredMessage: string) {
  return z
    .string()
    .trim()
    .min(1, { error: requiredMessage })
    .max(MEMBER_NAME_MAX_LENGTH, { error: copy.nameTooLong });
}

/** The server rule (private.normalise_phone), mirrored for early feedback: stored as +233 and 9 digits. */
export const phoneSchema = optionalTextSchema.transform((typedPhone, context) => {
  if (typedPhone === null) {
    return null;
  }
  const storedPhone = normaliseGhanaPhone(typedPhone);
  if (storedPhone === null) {
    context.addIssue({ code: "custom", message: copy.phoneInvalid });
    return z.NEVER;
  }
  return storedPhone;
});

const emailSchema = optionalTextSchema.pipe(
  z
    .string()
    .max(MEMBER_EMAIL_MAX_LENGTH, { error: copy.emailInvalid })
    .pipe(z.email({ error: copy.emailInvalid }))
    .nullable(),
);

const dateOfBirthSchema = optionalDateSchema.refine(
  (dateOfBirth) => dateOfBirth === null || dateOfBirth <= toChurchIsoDate(new Date()),
  { error: copy.dateOfBirthInFuture },
);

const membershipNumberSchema = optionalTextSchema.pipe(
  z
    .string()
    .max(MEMBERSHIP_NUMBER_MAX_LENGTH, {
      error: copy.membershipNumberInvalid(MEMBERSHIP_NUMBER_MAX_LENGTH),
    })
    .regex(MEMBERSHIP_NUMBER_PATTERN, {
      error: copy.membershipNumberInvalid(MEMBERSHIP_NUMBER_MAX_LENGTH),
    })
    .nullable(),
);

/** A group of checkboxes gives a list, but React Hook Form gives one value (or false) when there is one box. */
const departmentIdsSchema = z
  .union([z.array(z.string()), z.string(), z.literal(false)])
  .transform((checked) => {
    if (checked === false) {
      return [];
    }
    return typeof checked === "string" ? [checked] : checked;
  })
  .pipe(z.array(z.guid()));

export const memberIdSchema = z.guid();

/** MEM-01: every field of the member form. The same schema validates in the browser and the server action. */
export const memberFormSchema = z.object({
  firstName: requiredNameSchema(copy.firstNameRequired),
  lastName: requiredNameSchema(copy.lastNameRequired),
  phone: phoneSchema,
  email: emailSchema,
  dateOfBirth: dateOfBirthSchema,
  adultConfirmed: z.boolean(),
  gender: optionalTextSchema,
  maritalStatus: optionalTextSchema,
  householdId: optionalIdSchema,
  areaId: optionalIdSchema,
  membershipNumber: membershipNumberSchema,
  departmentIds: departmentIdsSchema,
  firstVisitOn: optionalDateSchema,
  joinedOn: optionalDateSchema,
  status: z.enum(MEMBER_STATUSES, { error: copy.statusRequired }),
  smsOptOut: z.boolean(),
  // The database refuses every save without consent (pConsentGiven), so the box is ticked again each time.
  consentGiven: z.boolean().refine((isGiven) => isGiven, { error: copy.consentRequired }),
});

/** A new member (memberId null) or the member being edited. */
export const saveMemberSchema = z.object({
  memberId: memberIdSchema.nullable(),
  member: memberFormSchema,
});

/** What the duplicate warning compares: the phone, or the full name with the date of birth. */
export const memberDuplicateCheckSchema = memberFormSchema
  .pick({ firstName: true, lastName: true, dateOfBirth: true, phone: true })
  .extend({ excludeMemberId: memberIdSchema.nullable() });

export const archiveMemberSchema = z.object({
  memberId: memberIdSchema,
  reason: z
    .string()
    .trim()
    .min(1, { error: copy.reasonRequired })
    .max(MEMBER_ARCHIVE_REASON_MAX_LENGTH, {
      error: copy.reasonTooLong(MEMBER_ARCHIVE_REASON_MAX_LENGTH),
    }),
});

export const restoreMemberSchema = z.object({ memberId: memberIdSchema });

export type MemberFormInput = z.input<typeof memberFormSchema>;
export type MemberFormValues = z.output<typeof memberFormSchema>;
export type SaveMemberInput = z.input<typeof saveMemberSchema>;
export type MemberDuplicateCheckInput = z.input<typeof memberDuplicateCheckSchema>;
export type MemberDuplicateCheckValues = z.output<typeof memberDuplicateCheckSchema>;
export type ArchiveMemberInput = z.input<typeof archiveMemberSchema>;
export type RestoreMemberInput = z.input<typeof restoreMemberSchema>;
