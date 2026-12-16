import {
  AddMemberPastoralNoteDocument,
  SaveMemberMedicalNotesDocument,
  SetMemberPhotoDocument,
  UpdateMemberProfileDetailsDocument,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runMutation } from "@config/graphql-client";
import type { StorageClient } from "@config/storage-client";
import { MEMBER_PHOTO_BUCKET, MEMBER_PHOTO_EXTENSIONS } from "@core/data/member-profile.data";
import type { Result } from "@core/errors/app-error";
import type {
  MemberMedicalNotesFormValues,
  MemberProfileDetailsFormValues,
} from "@core/schemas/member-profile.schema";
import { toSavedId } from "@core/services/members/member-write.service";

type SavedRecord = { readonly id: string } | null;

function toSaved(operation: string, record: SavedRecord): Result<undefined> {
  const saved = toSavedId(operation, record);
  return saved.ok ? { ok: true, data: undefined } : saved;
}

/** LBC-63: replaces every extra profile field, so all are sent. An empty title list is stored as none. */
export async function updateMemberProfileDetails(
  client: Client,
  memberId: string,
  details: MemberProfileDetailsFormValues,
): Promise<Result<undefined>> {
  const { leadershipTitles, ...fields } = details;
  const result = await runMutation({
    client,
    document: UpdateMemberProfileDetailsDocument,
    variables: {
      memberId,
      ...fields,
      leadershipTitles: leadershipTitles.length === 0 ? null : leadershipTitles,
    },
  });
  return result.ok
    ? toSaved("updateMemberProfileDetails", result.data.updateMemberProfileDetails)
    : result;
}

/** Replaces both notes; an empty one is cleared. */
export async function saveMemberMedicalNotes(
  client: Client,
  memberId: string,
  notes: MemberMedicalNotesFormValues,
): Promise<Result<undefined>> {
  const result = await runMutation({
    client,
    document: SaveMemberMedicalNotesDocument,
    variables: { memberId, ...notes },
  });
  return result.ok ? toSaved("saveMemberMedicalNotes", result.data.saveMemberMedicalNotes) : result;
}

/** Appends a note; notes are never edited or deleted. */
export async function addMemberPastoralNote(
  client: Client,
  memberId: string,
  body: string,
): Promise<Result<undefined>> {
  const result = await runMutation({
    client,
    document: AddMemberPastoralNoteDocument,
    variables: { memberId, body },
  });
  return result.ok ? toSaved("addMemberPastoralNote", result.data.addMemberPastoralNote) : result;
}

async function setMemberPhotoPath(
  client: Client,
  memberId: string,
  photoPath: string | null,
): Promise<Result<string | null>> {
  const result = await runMutation({
    client,
    document: SetMemberPhotoDocument,
    variables: { memberId, photoPath },
  });
  if (!result.ok) {
    return result;
  }
  const saved = toSavedId("setMemberPhoto", result.data.setMemberPhoto);
  return saved.ok ? { ok: true, data: result.data.setMemberPhoto?.photoPath ?? null } : saved;
}

export type MemberPhotoStore = {
  readonly client: Client;
  readonly storage: StorageClient;
};

/** The old file is only tidied up: the record already points at the new photo (or none) when it goes. */
async function deleteOldPhoto(storage: StorageClient, oldPath: string | null): Promise<void> {
  if (oldPath === null) {
    return;
  }
  const removed = await storage.remove({ bucket: MEMBER_PHOTO_BUCKET, path: oldPath });
  if (!removed.ok) {
    logger.warn("Could not delete the previous member photo", {
      code: removed.error.code,
      detail: removed.error.technicalDetail,
    });
  }
}

export type ReplaceMemberPhotoOptions = {
  readonly memberId: string;
  readonly photo: File;
  /** The path saved before, deleted once the new photo is saved. */
  readonly oldPath: string | null;
  /** A new unique file name per upload, so a cached signed link never shows the old picture. */
  readonly fileId: string;
};

/** Uploads the photo under <member id>/ in the private bucket, then saves its path on the member. */
export async function replaceMemberPhoto(
  { client, storage }: MemberPhotoStore,
  { memberId, photo, oldPath, fileId }: ReplaceMemberPhotoOptions,
): Promise<Result<undefined>> {
  const extension = MEMBER_PHOTO_EXTENSIONS[photo.type] ?? "";
  const photoPath = `${memberId}/${fileId}.${extension}`;
  const uploaded = await storage.upload({ bucket: MEMBER_PHOTO_BUCKET, path: photoPath }, photo);
  if (!uploaded.ok) {
    return uploaded;
  }
  const saved = await setMemberPhotoPath(client, memberId, photoPath);
  if (!saved.ok) {
    await deleteOldPhoto(storage, photoPath);
    return saved;
  }
  await deleteOldPhoto(storage, oldPath);
  return { ok: true, data: undefined };
}

/** Clears the photo on the member, then deletes the file. */
export async function removeMemberPhoto(
  { client, storage }: MemberPhotoStore,
  memberId: string,
  oldPath: string | null,
): Promise<Result<undefined>> {
  const saved = await setMemberPhotoPath(client, memberId, null);
  if (!saved.ok) {
    return saved;
  }
  await deleteOldPhoto(storage, oldPath);
  return { ok: true, data: undefined };
}
