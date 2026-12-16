import type { ContactMethod, MemberHowJoined } from "@lbc/db/dashboard";

import type { MemberProfileTabId } from "@core/data/member-profile.data";
import type { ActionResult, Result } from "@core/errors/app-error";
import type {
  AddMemberPastoralNoteInput,
  RemoveMemberPhotoInput,
  SaveMemberMedicalNotesInput,
  SaveMemberProfileDetailsInput,
} from "@core/schemas/member-profile.schema";
import type { StaffMember } from "@core/types/staff.types";
import type { MemberFollowUpsView } from "@core/services/visitors/visitors.service";

/** The extra profile fields (LBC-63). Dates are YYYY-MM-DD. */
export type MemberProfileExtras = {
  readonly preferredName: string | null;
  readonly photoPath: string | null;
  readonly secondPhone: string | null;
  readonly preferredContactMethod: ContactMethod | null;
  readonly occupation: string | null;
  readonly employer: string | null;
  readonly nationality: string | null;
  readonly primaryLanguage: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactRelationship: string | null;
  readonly emergencyContactPhone: string | null;
  readonly marriedOn: string | null;
  readonly savedOn: string | null;
  readonly baptisedOn: string | null;
  readonly baptismPlace: string | null;
  readonly howJoined: MemberHowJoined | null;
  readonly leadershipTitles: readonly string[];
};

export type MemberMedicalNotes = {
  readonly allergies: string | null;
  readonly medicalNotes: string | null;
  readonly updatedAt: string;
};

export type MemberPastoralNote = {
  readonly id: string;
  readonly body: string;
  readonly createdAt: string;
  readonly authorName: string | null;
};

export type MemberActivityEntry = {
  readonly id: string;
  /** INSERT, UPDATE or DELETE. */
  readonly action: string;
  readonly actorName: string | null;
  readonly occurredAt: string;
  /** Column names (snake_case) changed by an UPDATE. */
  readonly changedFields: readonly string[];
};

/** One page of a newest-first list read with a cursor. */
export type CursorPage<TEntry> = {
  readonly entries: readonly TEntry[];
  /** The cursor of the next (older) page, or null on the last page. */
  readonly nextCursor: string | null;
};

/** What the open tab needs beyond the profile itself. Each read can fail on its own. */
export type MemberProfileTabContent =
  | { readonly tab: "overview"; readonly photoUrl: string | null }
  | { readonly tab: "contact" | "attendance" | "giving" }
  | { readonly tab: "church"; readonly followUps: MemberFollowUpsView | null }
  | { readonly tab: "medical"; readonly medicalNotes: Result<MemberMedicalNotes | null> }
  | { readonly tab: "pastoral"; readonly pastoralNotes: Result<CursorPage<MemberPastoralNote>> }
  | { readonly tab: "activity"; readonly activity: Result<CursorPage<MemberActivityEntry>> }
  | { readonly tab: "account"; readonly staffAccount: StaffMember | null };

/** What the signed-in roles may do on the profile; the database checks every write again. */
export type MemberProfilePermissions = {
  readonly canWriteDetails: boolean;
  readonly canWriteMedicalNotes: boolean;
  readonly canAddPastoralNotes: boolean;
};

export type MemberProfileTabActions = {
  readonly saveMedicalNotes: (input: SaveMemberMedicalNotesInput) => Promise<ActionResult>;
  readonly addPastoralNote: (input: AddMemberPastoralNoteInput) => Promise<ActionResult>;
  readonly uploadPhoto: (formData: FormData) => Promise<ActionResult>;
  readonly removePhoto: (input: RemoveMemberPhotoInput) => Promise<ActionResult>;
};

export type SaveMemberProfileDetailsAction = (
  input: SaveMemberProfileDetailsInput,
) => Promise<ActionResult>;

export type { MemberProfileTabId };
