"use server";

import type { Client } from "@urql/core";

import { MEMBER_WRITE_ROLES } from "@core/auth/roles";
import {
  MEDICAL_NOTES_ROLES,
  MEMBER_PHOTO_FORM_FIELDS,
  PASTORAL_NOTES_ROLES,
} from "@core/data/member-profile.data";
import type { ActionResult, Result } from "@core/errors/app-error";
import {
  addMemberPastoralNoteSchema,
  removeMemberPhotoSchema,
  saveMemberMedicalNotesSchema,
  saveMemberProfileDetailsSchema,
  uploadMemberPhotoSchema,
  type AddMemberPastoralNoteInput,
  type RemoveMemberPhotoInput,
  type SaveMemberMedicalNotesInput,
  type SaveMemberProfileDetailsInput,
} from "@core/schemas/member-profile.schema";
import { fetchMemberProfileExtras } from "@core/services/members/member-profile-tabs.service";
import {
  addMemberPastoralNote,
  removeMemberPhoto,
  replaceMemberPhoto,
  saveMemberMedicalNotes,
  updateMemberProfileDetails,
} from "@core/services/members/member-profile-write.service";
import { runMemberAction } from "@core/services/members/run-member-action";

/** LBC-63: saves every extra profile field. Super admin or secretary. */
export async function saveMemberProfileDetailsAction(
  input: SaveMemberProfileDetailsInput,
): Promise<ActionResult> {
  return runMemberAction({
    operation: "Save member profile details",
    schema: saveMemberProfileDetailsSchema,
    input,
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: true,
    run: ({ client }, { memberId, details }) =>
      updateMemberProfileDetails(client, memberId, details),
  });
}

/** LBC-63: the super admin, or a children's ministry head for a child of that ministry (the database decides). */
export async function saveMemberMedicalNotesAction(
  input: SaveMemberMedicalNotesInput,
): Promise<ActionResult> {
  return runMemberAction({
    operation: "Save medical notes",
    schema: saveMemberMedicalNotesSchema,
    input,
    allowedRoles: MEDICAL_NOTES_ROLES,
    isWrite: true,
    run: ({ client }, { memberId, notes }) => saveMemberMedicalNotes(client, memberId, notes),
  });
}

/** LBC-63: the pastor appends a note. */
export async function addMemberPastoralNoteAction(
  input: AddMemberPastoralNoteInput,
): Promise<ActionResult> {
  return runMemberAction({
    operation: "Add pastoral note",
    schema: addMemberPastoralNoteSchema,
    input,
    allowedRoles: PASTORAL_NOTES_ROLES,
    isWrite: true,
    run: ({ client }, { memberId, note }) => addMemberPastoralNote(client, memberId, note.body),
  });
}

async function readCurrentPhotoPath(
  client: Client,
  memberId: string,
): Promise<Result<string | null>> {
  const extras = await fetchMemberProfileExtras(client, memberId);
  return extras.ok ? { ok: true, data: extras.data?.photoPath ?? null } : extras;
}

/** LBC-63: uploads a new profile photo and deletes the old one. Super admin or secretary. */
export async function uploadMemberPhotoAction(formData: FormData): Promise<ActionResult> {
  return runMemberAction({
    operation: "Upload member photo",
    schema: uploadMemberPhotoSchema,
    input: {
      memberId: formData.get(MEMBER_PHOTO_FORM_FIELDS.memberId),
      photo: formData.get(MEMBER_PHOTO_FORM_FIELDS.photo),
    },
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: true,
    run: async ({ client, storage }, { memberId, photo }) => {
      const oldPath = await readCurrentPhotoPath(client, memberId);
      if (!oldPath.ok) {
        return oldPath;
      }
      return replaceMemberPhoto(
        { client, storage },
        { memberId, photo, oldPath: oldPath.data, fileId: crypto.randomUUID() },
      );
    },
  });
}

/** LBC-63: removes the profile photo. Super admin or secretary. */
export async function removeMemberPhotoAction(
  input: RemoveMemberPhotoInput,
): Promise<ActionResult> {
  return runMemberAction({
    operation: "Remove member photo",
    schema: removeMemberPhotoSchema,
    input,
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: true,
    run: async ({ client, storage }, { memberId }) => {
      const oldPath = await readCurrentPhotoPath(client, memberId);
      if (!oldPath.ok) {
        return oldPath;
      }
      return removeMemberPhoto({ client, storage }, memberId, oldPath.data);
    },
  });
}
