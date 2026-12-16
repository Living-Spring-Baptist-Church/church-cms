import Link from "next/link";
import type { ReactNode } from "react";

import { Alert, Button, Icon } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { ROUTES } from "@core/data/routes.data";
import type {
  ArchiveMemberAction,
  MemberProfile,
  RestoreMemberAction,
} from "@core/types/members.types";
import { ArchiveMemberButton } from "@features/members/components/archive-member-button/archive-member-button";
import { RestoreMemberButton } from "@features/members/components/restore-member-button/restore-member-button";
import { buildMemberEditHref } from "@helpers/members.utils";

type MemberProfileHeaderProps = {
  profile: MemberProfile;
  /** Super admin and secretary: Edit and Archive. */
  canWrite: boolean;
  /** Super admin only: Restore on an archived record. */
  canRestore: boolean;
  archiveMember: ArchiveMemberAction;
  restoreMember: RestoreMemberAction;
  /** Actions from other features that the caller has already checked by role, such as Convert to member. */
  extraActions?: ReactNode;
};

/** The member's name with the write actions their role allows, and a notice when the record is archived. */
export function MemberProfileHeader({
  profile,
  canWrite,
  canRestore,
  archiveMember,
  restoreMember,
  extraActions,
}: MemberProfileHeaderProps) {
  const copy = MEMBERS_COPY.profile;
  const showsWriteActions = canWrite && !profile.isArchived;
  const hasExtraActions = extraActions !== undefined && extraActions !== null;
  return (
    <header className="flex flex-col gap-4">
      <Link
        href={ROUTES.members}
        className="flex min-h-11 items-center gap-2 self-start text-sm text-link underline-offset-4 hover:underline"
      >
        <Icon name="chevron-left" />
        {copy.backToList}
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h1 id="member-heading" className="text-2xl font-semibold break-words text-primary">
          {profile.fullName}
        </h1>
        {showsWriteActions || hasExtraActions ? (
          <div className="flex flex-wrap gap-3">
            {showsWriteActions ? (
              <>
                <Button asChild>
                  <Link href={buildMemberEditHref(profile.id)}>{copy.edit}</Link>
                </Button>
                <ArchiveMemberButton
                  memberId={profile.id}
                  fullName={profile.fullName}
                  archiveMember={archiveMember}
                />
              </>
            ) : null}
            {extraActions}
          </div>
        ) : null}
      </div>
      {profile.isArchived ? (
        <Alert variant="info">
          <p className="font-semibold">{copy.archivedTitle}</p>
          {profile.archiveReason === null ? null : (
            <p className="break-words">{copy.archivedReason(profile.archiveReason)}</p>
          )}
        </Alert>
      ) : null}
      {profile.isArchived && canRestore ? (
        <RestoreMemberButton
          memberId={profile.id}
          fullName={profile.fullName}
          restoreMember={restoreMember}
        />
      ) : null}
    </header>
  );
}
