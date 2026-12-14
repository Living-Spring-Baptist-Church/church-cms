import type { MemberStatus } from "@lbc/db/dashboard";
import { Badge } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { ARCHIVED_BADGE_VARIANT, MEMBER_STATUS_BADGES } from "@core/data/members.data";

type MemberStatusLabelProps = {
  status: MemberStatus;
  isArchived: boolean;
};

/** The status as words. Active stays plain text; anything unusual, and an archived record, gets a badge. */
export function MemberStatusLabel({ status, isArchived }: MemberStatusLabelProps) {
  const badgeVariant = MEMBER_STATUS_BADGES[status];
  const statusLabel = MEMBERS_COPY.statusLabels[status];
  return (
    <span className="flex flex-wrap items-center gap-1">
      {badgeVariant === null ? (
        <span>{statusLabel}</span>
      ) : (
        <Badge variant={badgeVariant}>{statusLabel}</Badge>
      )}
      {isArchived ? <Badge variant={ARCHIVED_BADGE_VARIANT}>{MEMBERS_COPY.archived}</Badge> : null}
    </span>
  );
}
