import { z } from "zod";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import {
  CONTACT_METHODS,
  HOW_JOINED_VALUES,
  MEMBER_LEADERSHIP_TITLES_MAX_COUNT,
  MEMBER_NOTE_MAX_LENGTH,
  MEMBER_PHOTO_EXTENSIONS,
  MEMBER_PHOTO_MAX_BYTES,
  MEMBER_PROFILE_TEXT_MAX_LENGTH,
} from "@core/data/member-profile.data";
import {
  memberIdSchema,
  optionalDateSchema,
  optionalTextSchema,
  phoneSchema,
} from "@core/schemas/members.schema";
import { toChurchIsoDate } from "@helpers/date.utils";

const copy = MEMBER_PROFILE_COPY.validation;

const profileTextSchema = optionalTextSchema.pipe(
  z
    .string()
    .max(MEMBER_PROFILE_TEXT_MAX_LENGTH, {
      error: copy.textTooLong(MEMBER_PROFILE_TEXT_MAX_LENGTH),
    })
    .nullable(),
);

const pastDateSchema = optionalDateSchema.refine(
  (isoDate) => isoDate === null || isoDate <= toChurchIsoDate(new Date()),
  { error: copy.dateInFuture },
);

const noteSchema = optionalTextSchema.pipe(
  z
    .string()
    .max(MEMBER_NOTE_MAX_LENGTH, { error: copy.noteTooLong(MEMBER_NOTE_MAX_LENGTH) })
    .nullable(),
);

/** The form gives one title per line; the parsed value is a list, which parses again in the action. */
const leadershipTitlesSchema = z
  .union([z.string(), z.array(z.string())])
  .transform((typed) =>
    (typeof typed === "string" ? typed.split("\n") : typed)
      .map((title) => title.trim())
      .filter((title) => title !== ""),
  )
  .pipe(
    z
      .array(
        z.string().max(MEMBER_PROFILE_TEXT_MAX_LENGTH, {
          error: copy.textTooLong(MEMBER_PROFILE_TEXT_MAX_LENGTH),
        }),
      )
      .max(MEMBER_LEADERSHIP_TITLES_MAX_COUNT, {
        error: copy.tooManyTitles(MEMBER_LEADERSHIP_TITLES_MAX_COUNT),
      }),
  );

/** LBC-63: every extra profile field. The database replaces them all, so the form always sends all. */
export const memberProfileDetailsFormSchema = z.object({
  preferredName: profileTextSchema,
  secondPhone: phoneSchema,
  preferredContactMethod: optionalTextSchema.pipe(
    z.enum(CONTACT_METHODS, { error: copy.contactMethodInvalid }).nullable(),
  ),
  occupation: profileTextSchema,
  employer: profileTextSchema,
  nationality: profileTextSchema,
  primaryLanguage: profileTextSchema,
  emergencyContactName: profileTextSchema,
  emergencyContactRelationship: profileTextSchema,
  emergencyContactPhone: phoneSchema,
  marriedOn: pastDateSchema,
  savedOn: pastDateSchema,
  baptisedOn: pastDateSchema,
  baptismPlace: profileTextSchema,
  howJoined: optionalTextSchema.pipe(
    z.enum(HOW_JOINED_VALUES, { error: copy.howJoinedInvalid }).nullable(),
  ),
  leadershipTitles: leadershipTitlesSchema,
});

export const saveMemberProfileDetailsSchema = z.object({
  memberId: memberIdSchema,
  details: memberProfileDetailsFormSchema,
});

export const memberMedicalNotesFormSchema = z.object({
  allergies: noteSchema,
  medicalNotes: noteSchema,
});

export const saveMemberMedicalNotesSchema = z.object({
  memberId: memberIdSchema,
  notes: memberMedicalNotesFormSchema,
});

export const pastoralNoteFormSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, { error: copy.noteRequired })
    .max(MEMBER_NOTE_MAX_LENGTH, { error: copy.noteTooLong(MEMBER_NOTE_MAX_LENGTH) }),
});

export const addMemberPastoralNoteSchema = z.object({
  memberId: memberIdSchema,
  note: pastoralNoteFormSchema,
});

/** The bucket accepts the same types and size, so this only gives earlier, plainer feedback. */
export const memberPhotoFileSchema = z
  .instanceof(File, { error: copy.photoRequired })
  .refine((photo) => photo.size > 0, { error: copy.photoRequired })
  .refine((photo) => photo.type in MEMBER_PHOTO_EXTENSIONS, { error: copy.photoType })
  .refine((photo) => photo.size <= MEMBER_PHOTO_MAX_BYTES, { error: copy.photoTooLarge });

export const uploadMemberPhotoSchema = z.object({
  memberId: memberIdSchema,
  photo: memberPhotoFileSchema,
});

export const removeMemberPhotoSchema = z.object({ memberId: memberIdSchema });

export type MemberProfileDetailsFormInput = z.input<typeof memberProfileDetailsFormSchema>;
export type MemberProfileDetailsFormValues = z.output<typeof memberProfileDetailsFormSchema>;
export type SaveMemberProfileDetailsInput = z.input<typeof saveMemberProfileDetailsSchema>;
export type MemberMedicalNotesFormInput = z.input<typeof memberMedicalNotesFormSchema>;
export type MemberMedicalNotesFormValues = z.output<typeof memberMedicalNotesFormSchema>;
export type SaveMemberMedicalNotesInput = z.input<typeof saveMemberMedicalNotesSchema>;
export type PastoralNoteFormInput = z.input<typeof pastoralNoteFormSchema>;
export type PastoralNoteFormValues = z.output<typeof pastoralNoteFormSchema>;
export type AddMemberPastoralNoteInput = z.input<typeof addMemberPastoralNoteSchema>;
export type RemoveMemberPhotoInput = z.input<typeof removeMemberPhotoSchema>;
