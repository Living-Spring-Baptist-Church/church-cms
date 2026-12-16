import type { SelectOption } from "@lbc/ui";

import type { StaffRoleName } from "@core/auth/roles";
import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";

/** The profile tabs (LBC-63), in the order they show. The URL keeps the open one in ?tab=. */
export const MEMBER_PROFILE_TAB_IDS = [
  "overview",
  "contact",
  "church",
  "attendance",
  "medical",
  "pastoral",
  "activity",
  "giving",
  "account",
] as const;

export type MemberProfileTabId = (typeof MEMBER_PROFILE_TAB_IDS)[number];

export const DEFAULT_MEMBER_PROFILE_TAB: MemberProfileTabId = "overview";

export const MEMBER_PROFILE_PARAMS = {
  tab: "tab",
  /** The cursor of a paginated tab (pastoral notes, activity). */
  after: "after",
} as const;

const PROFILE_READER_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "department_head",
  "area_leader",
];

/** Medical notes: the super admin, and children's ministry heads for their children (checked again per member). */
export const MEDICAL_NOTES_ROLES: readonly StaffRoleName[] = ["super_admin", "department_head"];

/** Roles that read every member's medical notes. */
export const SUPER_MEDICAL_NOTES_ROLES: readonly StaffRoleName[] = ["super_admin"];

/** The department head reaches medical notes only through a children's ministry. */
export const CHILDREN_MEDICAL_NOTES_ROLES: readonly StaffRoleName[] = ["department_head"];

/** Pastoral notes are the pastor's alone (append-only). */
export const PASTORAL_NOTES_ROLES: readonly StaffRoleName[] = ["pastor"];

/** The audit history of a member: super admin and secretary. */
export const MEMBER_ACTIVITY_ROLES: readonly StaffRoleName[] = ["super_admin", "secretary"];

export const MEMBER_GIVING_ROLES: readonly StaffRoleName[] = ["treasurer", "pastor"];

export const MEMBER_ACCOUNT_ROLES: readonly StaffRoleName[] = ["super_admin"];

export type MemberProfileTabConfig = {
  readonly id: MemberProfileTabId;
  readonly label: string;
  readonly allowedRoles: readonly StaffRoleName[];
};

const TAB_LABELS = MEMBER_PROFILE_COPY.tabs;

export const MEMBER_PROFILE_TABS: readonly MemberProfileTabConfig[] = [
  { id: "overview", label: TAB_LABELS.overview, allowedRoles: PROFILE_READER_ROLES },
  { id: "contact", label: TAB_LABELS.contact, allowedRoles: PROFILE_READER_ROLES },
  { id: "church", label: TAB_LABELS.church, allowedRoles: PROFILE_READER_ROLES },
  { id: "attendance", label: TAB_LABELS.attendance, allowedRoles: PROFILE_READER_ROLES },
  { id: "medical", label: TAB_LABELS.medical, allowedRoles: MEDICAL_NOTES_ROLES },
  { id: "pastoral", label: TAB_LABELS.pastoral, allowedRoles: PASTORAL_NOTES_ROLES },
  { id: "activity", label: TAB_LABELS.activity, allowedRoles: MEMBER_ACTIVITY_ROLES },
  { id: "giving", label: TAB_LABELS.giving, allowedRoles: MEMBER_GIVING_ROLES },
  { id: "account", label: TAB_LABELS.account, allowedRoles: MEMBER_ACCOUNT_ROLES },
];

/** The database limits (private.member_profile_text_max_length and friends), mirrored for early feedback. */
export const MEMBER_PROFILE_TEXT_MAX_LENGTH = 200;
export const MEMBER_LEADERSHIP_TITLES_MAX_COUNT = 10;
export const MEMBER_NOTE_MAX_LENGTH = 4000;

export const CONTACT_METHODS = ["phone", "sms", "email", "whatsapp"] as const;
export const HOW_JOINED_VALUES = ["transfer", "baptism", "profession_of_faith", "other"] as const;

export const CONTACT_METHOD_OPTIONS: readonly SelectOption[] = CONTACT_METHODS.map((method) => ({
  value: method,
  label: MEMBER_PROFILE_COPY.contactMethods[method],
}));

export const HOW_JOINED_OPTIONS: readonly SelectOption[] = HOW_JOINED_VALUES.map((howJoined) => ({
  value: howJoined,
  label: MEMBER_PROFILE_COPY.howJoined[howJoined],
}));

export const MEMBER_PASTORAL_NOTES_PAGE_SIZE = 10;
export const MEMBER_ACTIVITY_PAGE_SIZE = 20;

/** The private bucket of profile photos; objects live under <member id>/. */
export const MEMBER_PHOTO_BUCKET = "member-photos";
const BYTES_PER_MEBIBYTE = 1_048_576;
export const MEMBER_PHOTO_MAX_MEBIBYTES = 2;
export const MEMBER_PHOTO_MAX_BYTES = MEMBER_PHOTO_MAX_MEBIBYTES * BYTES_PER_MEBIBYTE;
/** The accepted types and the file extension each is stored with. */
export const MEMBER_PHOTO_EXTENSIONS: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
export const MEMBER_PHOTO_ACCEPT = Object.keys(MEMBER_PHOTO_EXTENSIONS).join(",");
/** How long a signed photo link works: long enough for one visit to the profile. */
export const MEMBER_PHOTO_SIGNED_URL_SECONDS = 600;
export const MEMBER_PHOTO_SIZE_PIXELS = 96;
/** The form field names the photo dialog posts to the upload action. */
export const MEMBER_PHOTO_FORM_FIELDS = { memberId: "memberId", photo: "photo" } as const;
