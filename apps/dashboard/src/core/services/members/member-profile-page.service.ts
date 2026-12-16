import type { Client } from "@urql/core";

import type { StorageClient } from "@config/storage-client";
import {
  hasRole,
  MEMBER_WRITE_ROLES,
  VISITOR_CARE_ROLES,
  type StaffRoleName,
} from "@core/auth/roles";
import {
  MEMBER_ACCOUNT_ROLES,
  PASTORAL_NOTES_ROLES,
  type MemberProfileTabConfig,
  type MemberProfileTabId,
} from "@core/data/member-profile.data";
import type { Result } from "@core/errors/app-error";
import { fetchMemberProfile } from "@core/services/members/member-profile.service";
import {
  fetchMemberProfileExtras,
  fetchMemberStaffAccount,
  loadMemberProfileTabContent,
} from "@core/services/members/member-profile-tabs.service";
import type {
  MemberProfileExtras,
  MemberProfilePermissions,
  MemberProfileTabContent,
} from "@core/types/member-profile.types";
import type { MemberProfile } from "@core/types/members.types";
import type { StaffMember } from "@core/types/staff.types";
import {
  parseMemberProfileTab,
  visibleMemberProfileTabs,
} from "@helpers/member-profile-tabs.utils";

const PAGINATED_TABS: readonly MemberProfileTabId[] = ["pastoral", "activity"];

export type MemberProfilePageRequest = {
  readonly client: Client;
  readonly storage: StorageClient;
  readonly roles: readonly StaffRoleName[];
  readonly memberId: string;
  /** The ?tab= value; an unknown or hidden tab opens the first visible one. */
  readonly requestedTab: string | null;
  /** The ?after= cursor; used only by the paginated tabs. */
  readonly requestedCursor: string | null;
  /** Today in the church's time zone, for overdue follow-ups. */
  readonly today: string;
};

export type MemberProfilePageView = {
  readonly profile: MemberProfile;
  /** Null when the extra details failed to load. */
  readonly extras: MemberProfileExtras | null;
  readonly tabs: readonly MemberProfileTabConfig[];
  readonly selectedTab: MemberProfileTabId;
  readonly content: MemberProfileTabContent;
  readonly after: string | null;
  readonly permissions: MemberProfilePermissions;
};

async function readStaffAccount(request: MemberProfilePageRequest): Promise<StaffMember | null> {
  if (!hasRole(request.roles, MEMBER_ACCOUNT_ROLES)) {
    return null;
  }
  const account = await fetchMemberStaffAccount(request.client, request.memberId);
  return account.ok ? account.data : null;
}

/**
 * LBC-63: the profile, its extra details, the tabs the roles may use and the open tab's content.
 * Null when the member does not exist or RLS hides them. Only a failed profile read fails the page.
 */
export async function loadMemberProfilePage(
  request: MemberProfilePageRequest,
): Promise<Result<MemberProfilePageView | null>> {
  const { client, roles, memberId } = request;
  const [profileResult, extrasResult, staffAccount] = await Promise.all([
    fetchMemberProfile(client, memberId),
    fetchMemberProfileExtras(client, memberId),
    readStaffAccount(request),
  ]);
  if (!profileResult.ok || profileResult.data === null) {
    return profileResult.ok ? { ok: true, data: null } : profileResult;
  }
  const profile = profileResult.data;
  const extras = extrasResult.ok ? extrasResult.data : null;
  const tabs = visibleMemberProfileTabs({
    roles,
    isInChildrensMinistry: profile.isInChildrensMinistry,
    hasStaffAccount: staffAccount !== null,
  });
  const selectedTab = parseMemberProfileTab(request.requestedTab, tabs);
  const after = PAGINATED_TABS.includes(selectedTab) ? request.requestedCursor : null;
  const content = await loadMemberProfileTabContent({
    client,
    storage: request.storage,
    memberId,
    tab: selectedTab,
    after,
    photoPath: extras?.photoPath ?? null,
    followUpsToday: hasRole(roles, VISITOR_CARE_ROLES) ? request.today : null,
    staffAccount,
  });
  const permissions: MemberProfilePermissions = {
    canWriteDetails: hasRole(roles, MEMBER_WRITE_ROLES),
    canWriteMedicalNotes: tabs.some((tab) => tab.id === "medical"),
    canAddPastoralNotes: hasRole(roles, PASTORAL_NOTES_ROLES),
  };
  return {
    ok: true,
    data: { profile, extras, tabs, selectedTab, content, after, permissions },
  };
}
