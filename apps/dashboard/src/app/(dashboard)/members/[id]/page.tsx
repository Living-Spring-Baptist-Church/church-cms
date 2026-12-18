import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  hasRole,
  MEMBER_LIST_ROLES,
  MEMBER_WRITE_ROLES,
  SUPER_ADMIN_ROLES,
  VISITOR_CARE_ROLES,
} from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_PROFILE_PARAMS } from "@core/data/member-profile.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import {
  addMemberPastoralNoteAction,
  removeMemberPhotoAction,
  saveMemberMedicalNotesAction,
  uploadMemberPhotoAction,
} from "@core/services/members/member-profile.actions";
import { loadMemberProfilePage } from "@core/services/members/member-profile-page.service";
import { archiveMemberAction, restoreMemberAction } from "@core/services/members/members.actions";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import { convertVisitorAction, saveFollowUpAction } from "@core/services/visitors/visitors.actions";
import {
  MemberProfileHeader,
  MemberProfileTabPanel,
  MemberProfileTabs,
} from "@features/members/components";
import { ConvertVisitorButton } from "@features/visitors/components";
import { toChurchIsoDate } from "@helpers/date.utils";
import { isUuid, toUrlSearchParams, type NextSearchParams } from "@helpers/members.utils";

export const metadata: Metadata = { title: MEMBERS_COPY.profile.pageTitle };

type MemberProfilePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<NextSearchParams>;
};

const TAB_ACTIONS = {
  saveMedicalNotes: saveMemberMedicalNotesAction,
  addPastoralNote: addMemberPastoralNoteAction,
  uploadPhoto: uploadMemberPhotoAction,
  removePhoto: removeMemberPhotoAction,
  saveFollowUp: saveFollowUpAction,
};

/** MEM-01, MEM-02 and LBC-63: one member's profile in tabs. RLS decides who sees whom and which sections. */
export default async function MemberProfilePage({ params, searchParams }: MemberProfilePageProps) {
  const { profile: staff, client, storage } = await requireRole(MEMBER_LIST_ROLES);
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const query = toUrlSearchParams(await searchParams);
  const timeZone = await loadChurchTimeZone(client);
  const result = await loadMemberProfilePage({
    client,
    storage,
    roles: staff.roles,
    memberId: id,
    requestedTab: query.get(MEMBER_PROFILE_PARAMS.tab),
    requestedCursor: query.get(MEMBER_PROFILE_PARAMS.after),
    today: toChurchIsoDate(new Date(), timeZone),
  });
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  if (result.data === null) {
    notFound();
  }
  const { profile: member, tabs, selectedTab } = result.data;
  const isOpenVisitor = member.status === "visitor" && !member.isArchived;
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="member-heading" className="flex flex-col gap-6">
        <MemberProfileHeader
          profile={member}
          canWrite={hasRole(staff.roles, MEMBER_WRITE_ROLES)}
          canRestore={hasRole(staff.roles, SUPER_ADMIN_ROLES)}
          archiveMember={archiveMemberAction}
          restoreMember={restoreMemberAction}
          extraActions={
            hasRole(staff.roles, VISITOR_CARE_ROLES) && isOpenVisitor ? (
              <ConvertVisitorButton
                memberId={member.id}
                fullName={member.fullName}
                convertVisitor={convertVisitorAction}
              />
            ) : null
          }
        />
        <MemberProfileTabs memberId={member.id} tabs={tabs} selectedTab={selectedTab}>
          <MemberProfileTabPanel {...result.data} actions={TAB_ACTIONS} timeZone={timeZone} />
        </MemberProfileTabs>
      </section>
    </main>
  );
}
