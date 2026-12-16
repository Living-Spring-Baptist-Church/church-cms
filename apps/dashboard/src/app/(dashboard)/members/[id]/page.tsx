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
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { fetchMemberProfile } from "@core/services/members/member-profile.service";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import { archiveMemberAction, restoreMemberAction } from "@core/services/members/members.actions";
import { convertVisitorAction, saveFollowUpAction } from "@core/services/visitors/visitors.actions";
import { loadMemberFollowUps } from "@core/services/visitors/visitors.service";
import {
  MemberAttendanceList,
  MemberProfileDetails,
  MemberProfileHeader,
} from "@features/members/components";
import { ConvertVisitorButton, VisitorFollowUps } from "@features/visitors/components";
import { toChurchIsoDate } from "@helpers/date.utils";
import { isUuid } from "@helpers/members.utils";

export const metadata: Metadata = { title: MEMBERS_COPY.profile.pageTitle };

type MemberProfilePageProps = {
  params: Promise<{ id: string }>;
};

/**
 * MEM-01 and MEM-02: one member's details, household, area, departments and recent attendance, and for
 * the visitor care roles their follow-ups and Convert to member. RLS decides who sees whom.
 */
export default async function MemberProfilePage({ params }: MemberProfilePageProps) {
  const { profile: staff, client } = await requireRole(MEMBER_LIST_ROLES);
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const canCare = hasRole(staff.roles, VISITOR_CARE_ROLES);
  const [result, timeZone, followUpsView] = await Promise.all([
    fetchMemberProfile(client, id),
    loadChurchTimeZone(client),
    canCare ? loadMemberFollowUps(client, id, toChurchIsoDate(new Date())) : null,
  ]);
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  const member = result.data;
  if (member === null) {
    notFound();
  }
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
            canCare && isOpenVisitor ? (
              <ConvertVisitorButton
                memberId={member.id}
                fullName={member.fullName}
                convertVisitor={convertVisitorAction}
              />
            ) : null
          }
        />
        <MemberProfileDetails profile={member} timeZone={timeZone} />
        {followUpsView === null ? null : (
          <VisitorFollowUps
            memberId={member.id}
            visitorName={member.fullName}
            followUps={followUpsView.followUps}
            canAdd={isOpenVisitor}
            assignees={followUpsView.assignees}
            saveFollowUp={saveFollowUpAction}
          />
        )}
        <MemberAttendanceList attendance={member.recentAttendance} timeZone={timeZone} />
      </section>
    </main>
  );
}
