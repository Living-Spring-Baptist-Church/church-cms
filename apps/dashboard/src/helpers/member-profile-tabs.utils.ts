import type {
  MemberActivityQuery,
  MemberPastoralNotesQuery,
  MemberProfileDetailsQuery,
} from "@lbc/db/dashboard";

import { filterByRoles, hasRole, type StaffRoleName } from "@core/auth/roles";
import { MEMBER_ACTIVITY_FIELD_LABELS, MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import {
  CHILDREN_MEDICAL_NOTES_ROLES,
  DEFAULT_MEMBER_PROFILE_TAB,
  MEMBER_PROFILE_PARAMS,
  MEMBER_PROFILE_TABS,
  SUPER_MEDICAL_NOTES_ROLES,
  type MemberProfileTabConfig,
  type MemberProfileTabId,
} from "@core/data/member-profile.data";
import { MEMBER_DETAILS_SEGMENT } from "@core/data/routes.data";
import type {
  CursorPage,
  MemberActivityEntry,
  MemberPastoralNote,
  MemberProfileExtras,
} from "@core/types/member-profile.types";
import type { MemberProfileDetailsFormInput } from "@core/schemas/member-profile.schema";
import { EMPTY_MEMBER_PROFILE_EXTRAS } from "@helpers/member-profile-sections.utils";
import { buildMemberEditHref, buildMemberProfileHref } from "@helpers/members.utils";

type MemberProfileDetailsNode =
  MemberProfileDetailsQuery["membersCollection"]["edges"][number]["node"];
type PastoralNotesConnection = MemberPastoralNotesQuery["memberPastoralNotesCollection"];
type ActivityConnection = NonNullable<MemberActivityQuery["listMemberActivity"]>;

export type MemberProfileTabsContext = {
  readonly roles: readonly StaffRoleName[];
  /** A department head reaches medical notes only for children of a children's ministry. */
  readonly isInChildrensMinistry: boolean;
  /** The Account tab shows only when the member also has a staff account. */
  readonly hasStaffAccount: boolean;
};

function isTabUsable(tab: MemberProfileTabConfig, context: MemberProfileTabsContext): boolean {
  if (tab.id === "medical" && !hasRole(context.roles, SUPER_MEDICAL_NOTES_ROLES)) {
    return hasRole(context.roles, CHILDREN_MEDICAL_NOTES_ROLES) && context.isInChildrensMinistry;
  }
  if (tab.id === "account") {
    return context.hasStaffAccount;
  }
  return true;
}

/** The tabs the signed-in roles can use on this member. The database still guards every read. */
export function visibleMemberProfileTabs(
  context: MemberProfileTabsContext,
): readonly MemberProfileTabConfig[] {
  return filterByRoles(MEMBER_PROFILE_TABS, context.roles).filter((tab) =>
    isTabUsable(tab, context),
  );
}

/** The tab named in the URL when it is one of the visible tabs, otherwise the first visible tab. */
export function parseMemberProfileTab(
  requestedTab: string | null,
  visibleTabs: readonly MemberProfileTabConfig[],
): MemberProfileTabId {
  const requested = visibleTabs.find((tab) => tab.id === requestedTab);
  return requested?.id ?? visibleTabs[0]?.id ?? DEFAULT_MEMBER_PROFILE_TAB;
}

/** The profile with a tab open, and for a paginated tab the cursor of the page. */
export function buildMemberProfileTabHref(
  memberId: string,
  tab: MemberProfileTabId,
  after: string | null = null,
): string {
  const params = new URLSearchParams();
  if (tab !== DEFAULT_MEMBER_PROFILE_TAB) {
    params.set(MEMBER_PROFILE_PARAMS.tab, tab);
  }
  if (after !== null) {
    params.set(MEMBER_PROFILE_PARAMS.after, after);
  }
  const query = params.toString();
  return query === ""
    ? buildMemberProfileHref(memberId)
    : `${buildMemberProfileHref(memberId)}?${query}`;
}

/** The page that edits the extra profile details, /members/[id]/edit/details. */
export function buildMemberDetailsEditHref(memberId: string): string {
  return `${buildMemberEditHref(memberId)}/${MEMBER_DETAILS_SEGMENT}`;
}

export function toMemberProfileExtras(node: MemberProfileDetailsNode): MemberProfileExtras {
  return {
    preferredName: node.preferredName,
    photoPath: node.photoPath,
    secondPhone: node.secondPhone,
    preferredContactMethod: node.preferredContactMethod,
    occupation: node.occupation,
    employer: node.employer,
    nationality: node.nationality,
    primaryLanguage: node.primaryLanguage,
    emergencyContactName: node.emergencyContactName,
    emergencyContactRelationship: node.emergencyContactRelationship,
    emergencyContactPhone: node.emergencyContactPhone,
    marriedOn: node.marriedOn,
    savedOn: node.savedOn,
    baptisedOn: node.baptisedOn,
    baptismPlace: node.baptismPlace,
    howJoined: node.howJoined,
    leadershipTitles: (node.leadershipTitles ?? []).filter((title) => title !== null),
  };
}

export function toPastoralNotesPage(
  connection: PastoralNotesConnection,
): CursorPage<MemberPastoralNote> {
  return {
    entries: connection.edges.map(({ node }) => ({
      id: node.id,
      body: node.body,
      createdAt: node.createdAt,
      authorName: node.author?.fullName ?? null,
    })),
    nextCursor: connection.pageInfo.hasNextPage ? connection.pageInfo.endCursor : null,
  };
}

/** Rows without an id or time cannot be keyed or placed, so they are skipped. */
export function toMemberActivityPage(
  connection: ActivityConnection | null,
): CursorPage<MemberActivityEntry> {
  if (connection === null) {
    return { entries: [], nextCursor: null };
  }
  const entries = connection.edges.flatMap(({ node }) =>
    node.id === null || node.occurredAt === null
      ? []
      : [
          {
            id: node.id,
            action: node.action ?? "",
            actorName: node.actorName,
            occurredAt: node.occurredAt,
            changedFields: (node.changedFields ?? []).filter((field) => field !== null),
          },
        ],
  );
  return {
    entries,
    nextCursor: connection.pageInfo.hasNextPage ? connection.pageInfo.endCursor : null,
  };
}

/** One plain sentence for an audit entry: created, deleted, or which fields changed (never values). */
export function describeMemberActivity(entry: MemberActivityEntry): string {
  const copy = MEMBER_PROFILE_COPY.activity;
  if (entry.action === "INSERT") {
    return copy.created;
  }
  if (entry.action === "DELETE") {
    return copy.deleted;
  }
  if (entry.changedFields.length === 0) {
    return copy.updatedNothing;
  }
  const fieldLabels = entry.changedFields.map(
    (field) => MEMBER_ACTIVITY_FIELD_LABELS[field] ?? field.replaceAll("_", " "),
  );
  return copy.updated(fieldLabels.join(", "));
}

const DETAIL_TEXT_FIELDS = [
  "preferredName",
  "secondPhone",
  "preferredContactMethod",
  "occupation",
  "employer",
  "nationality",
  "primaryLanguage",
  "emergencyContactName",
  "emergencyContactRelationship",
  "emergencyContactPhone",
  "marriedOn",
  "savedOn",
  "baptisedOn",
  "baptismPlace",
  "howJoined",
] as const satisfies readonly (keyof MemberProfileExtras & keyof MemberProfileDetailsFormInput)[];

/** The details form starts from the saved values: empty strings for blanks, one title per line. */
export function toMemberProfileDetailsDefaults(
  extras: MemberProfileExtras | null,
): MemberProfileDetailsFormInput {
  const saved = extras ?? EMPTY_MEMBER_PROFILE_EXTRAS;
  const textDefaults = Object.fromEntries(
    DETAIL_TEXT_FIELDS.map((field) => [field, saved[field] ?? ""]),
  ) as Record<(typeof DETAIL_TEXT_FIELDS)[number], string>;
  return { ...textDefaults, leadershipTitles: saved.leadershipTitles.join("\n") };
}
