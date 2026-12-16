import { z } from "zod";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { VISITORS_COPY } from "@core/copy/visitors.copy";
import {
  FOLLOW_UP_NOTES_MAX_LENGTH,
  FOLLOW_UP_STATUSES,
  HOW_HEARD_MAX_LENGTH,
} from "@core/data/visitors.data";
import {
  memberIdSchema,
  optionalDateSchema,
  optionalIdSchema,
  optionalTextSchema,
  phoneSchema,
  requiredNameSchema,
} from "@core/schemas/members.schema";
import { toChurchIsoDate } from "@helpers/date.utils";

const copy = VISITORS_COPY.validation;

/** A day that is not after today in church time, or null for "today" (the database default). */
const pastOrTodaySchema = optionalDateSchema.refine(
  (isoDate) => isoDate === null || isoDate <= toChurchIsoDate(new Date()),
  { error: copy.dateInFuture },
);

function limitedTextSchema(maxLength: number, message: string) {
  return optionalTextSchema.pipe(z.string().max(maxLength, { error: message }).nullable());
}

/** MEM-02: the quick visitor form. An adult only; children are registered with Register child. */
export const createVisitorSchema = z.object({
  firstName: requiredNameSchema(MEMBERS_COPY.validation.firstNameRequired),
  lastName: requiredNameSchema(MEMBERS_COPY.validation.lastNameRequired),
  phone: phoneSchema,
  firstVisitOn: pastOrTodaySchema,
  howHeard: limitedTextSchema(HOW_HEARD_MAX_LENGTH, copy.howHeardTooLong(HOW_HEARD_MAX_LENGTH)),
  consentGiven: z
    .boolean()
    .refine((isGiven) => isGiven, { error: MEMBERS_COPY.validation.consentRequired }),
});

export const convertVisitorSchema = z.object({
  memberId: memberIdSchema,
  joinedOn: pastOrTodaySchema,
});

/** A new follow-up (followupId null) for the visitor, or every field of an existing one. */
export const saveFollowUpSchema = z.object({
  followupId: memberIdSchema.nullable(),
  memberId: memberIdSchema,
  status: z.enum(FOLLOW_UP_STATUSES, { error: copy.statusRequired }),
  assignedTo: optionalIdSchema,
  dueOn: optionalDateSchema,
  notes: limitedTextSchema(
    FOLLOW_UP_NOTES_MAX_LENGTH,
    copy.notesTooLong(FOLLOW_UP_NOTES_MAX_LENGTH),
  ),
});

export type CreateVisitorInput = z.input<typeof createVisitorSchema>;
export type CreateVisitorValues = z.output<typeof createVisitorSchema>;
export type ConvertVisitorInput = z.input<typeof convertVisitorSchema>;
export type SaveFollowUpInput = z.input<typeof saveFollowUpSchema>;
export type SaveFollowUpValues = z.output<typeof saveFollowUpSchema>;
