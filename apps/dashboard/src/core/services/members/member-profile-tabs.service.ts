import {
  MemberActivityDocument,
  MemberMedicalNotesDocument,
  MemberPastoralNotesDocument,
  MemberProfileDetailsDocument,
  MemberStaffAccountDocument,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import type { StorageClient } from "@config/storage-client";
import {
  MEMBER_ACTIVITY_PAGE_SIZE,
  MEMBER_PASTORAL_NOTES_PAGE_SIZE,
  MEMBER_PHOTO_BUCKET,
  MEMBER_PHOTO_SIGNED_URL_SECONDS,
  type MemberProfileTabId,
} from "@core/data/member-profile.data";
import type { AppError, Result } from "@core/errors/app-error";
import { loadMemberFollowUps } from "@core/services/visitors/visitors.service";
import type {
  CursorPage,
  MemberActivityEntry,
  MemberMedicalNotes,
  MemberPastoralNote,
  MemberProfileExtras,
  MemberProfileTabContent,
} from "@core/types/member-profile.types";
import type { StaffMember } from "@core/types/staff.types";
import {
  toMemberActivityPage,
  toMemberProfileExtras,
  toPastoralNotesPage,
} from "@helpers/member-profile-tabs.utils";
import { toStaffMember } from "@helpers/staff.utils";

function logReadFailure(message: string, error: AppError): void {
  logger.error(message, { code: error.code, detail: error.technicalDetail });
}

/** Logs a failed read once, here, so callers only decide what to show. */
function logged<TData>(message: string, result: Result<TData>): Result<TData> {
  if (!result.ok) {
    logReadFailure(message, result.error);
  }
  return result;
}

export type MemberCursorRead = {
  readonly memberId: string;
  /** The cursor of the page to read; null reads the newest page. */
  readonly after: string | null;
};

/** The extra profile fields (LBC-63). Null when RLS hides the member. */
export async function fetchMemberProfileExtras(
  client: Client,
  memberId: string,
): Promise<Result<MemberProfileExtras | null>> {
  const result = await runQuery({
    client,
    document: MemberProfileDetailsDocument,
    variables: { id: memberId },
  });
  if (!result.ok) {
    return logged("Could not load the member profile details", result);
  }
  const [edge] = result.data.membersCollection.edges;
  return { ok: true, data: edge === undefined ? null : toMemberProfileExtras(edge.node) };
}

/** Null when none are recorded, or when the signed-in roles may not read them. */
export async function fetchMemberMedicalNotes(
  client: Client,
  memberId: string,
): Promise<Result<MemberMedicalNotes | null>> {
  const result = await runQuery({
    client,
    document: MemberMedicalNotesDocument,
    variables: { memberId },
  });
  if (!result.ok) {
    return logged("Could not load the medical notes", result);
  }
  const [edge] = result.data.memberMedicalNotesCollection.edges;
  return { ok: true, data: edge?.node ?? null };
}

/** Newest first. Empty for anyone but the pastor. */
export async function fetchMemberPastoralNotes(
  client: Client,
  { memberId, after }: MemberCursorRead,
): Promise<Result<CursorPage<MemberPastoralNote>>> {
  const result = await runQuery({
    client,
    document: MemberPastoralNotesDocument,
    variables: { memberId, first: MEMBER_PASTORAL_NOTES_PAGE_SIZE, after },
  });
  if (!result.ok) {
    return logged("Could not load the pastoral notes", result);
  }
  return { ok: true, data: toPastoralNotesPage(result.data.memberPastoralNotesCollection) };
}

/** Newest first, field names only. Empty for anyone but the super admin and secretary. */
export async function fetchMemberActivity(
  client: Client,
  { memberId, after }: MemberCursorRead,
): Promise<Result<CursorPage<MemberActivityEntry>>> {
  const result = await runQuery({
    client,
    document: MemberActivityDocument,
    variables: { memberId, first: MEMBER_ACTIVITY_PAGE_SIZE, after },
  });
  if (!result.ok) {
    return logged("Could not load the member activity", result);
  }
  return { ok: true, data: toMemberActivityPage(result.data.listMemberActivity) };
}

/** The staff account linked to the member (staff.member_id), or null when they have none. */
export async function fetchMemberStaffAccount(
  client: Client,
  memberId: string,
): Promise<Result<StaffMember | null>> {
  const result = await runQuery({
    client,
    document: MemberStaffAccountDocument,
    variables: { memberId },
  });
  if (!result.ok) {
    return logged("Could not load the member's staff account", result);
  }
  const [edge] = result.data.staffCollection.edges;
  return { ok: true, data: edge === undefined ? null : toStaffMember(edge.node) };
}

/** A short-lived link to the private photo. A failure shows no photo rather than failing the profile. */
export async function createMemberPhotoUrl(
  storage: StorageClient,
  photoPath: string | null,
): Promise<string | null> {
  if (photoPath === null) {
    return null;
  }
  const signed = await storage.createSignedUrl(
    { bucket: MEMBER_PHOTO_BUCKET, path: photoPath },
    MEMBER_PHOTO_SIGNED_URL_SECONDS,
  );
  if (!signed.ok) {
    logReadFailure("Could not sign the member photo link", signed.error);
    return null;
  }
  return signed.data;
}

export type MemberProfileTabRead = MemberCursorRead & {
  readonly client: Client;
  readonly storage: StorageClient;
  readonly tab: MemberProfileTabId;
  readonly photoPath: string | null;
  /** Today in the church's time zone, for overdue follow-ups. Null when the roles may not care for visitors. */
  readonly followUpsToday: string | null;
  readonly staffAccount: StaffMember | null;
};

/** Reads only what the open tab shows, so switching tabs never loads every section. */
export async function loadMemberProfileTabContent(
  read: MemberProfileTabRead,
): Promise<MemberProfileTabContent> {
  const { client, memberId, tab } = read;
  switch (tab) {
    case "overview":
      return { tab, photoUrl: await createMemberPhotoUrl(read.storage, read.photoPath) };
    case "church":
      return {
        tab,
        followUps:
          read.followUpsToday === null
            ? null
            : await loadMemberFollowUps(client, memberId, read.followUpsToday),
      };
    case "medical":
      return { tab, medicalNotes: await fetchMemberMedicalNotes(client, memberId) };
    case "pastoral":
      return { tab, pastoralNotes: await fetchMemberPastoralNotes(client, read) };
    case "activity":
      return { tab, activity: await fetchMemberActivity(client, read) };
    case "account":
      return { tab, staffAccount: read.staffAccount };
    default:
      return { tab };
  }
}
