import { Badge } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import { STAFF_STATUS_BADGES } from "@core/data/staff.data";
import type { StaffStatus } from "@core/types/staff.types";

type StaffStatusLabelProps = {
  status: StaffStatus;
};

/** The account status as words: plain text when active, a badge for a pending invite or a deactivation. */
export function StaffStatusLabel({ status }: StaffStatusLabelProps) {
  const badgeVariant = STAFF_STATUS_BADGES[status];
  const statusLabel = STAFF_COPY.status[status];
  return badgeVariant === null ? (
    <span>{statusLabel}</span>
  ) : (
    <Badge variant={badgeVariant}>{statusLabel}</Badge>
  );
}
