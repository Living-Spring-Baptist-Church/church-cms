import { Icon } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { FollowUpStatus } from "@core/types/visitors.types";

type FollowUpStatusLabelProps = {
  status: FollowUpStatus;
  isOverdue: boolean;
};

/** The status in words, and "Overdue" in words with an icon, so it never rests on colour alone. */
export function FollowUpStatusLabel({ status, isOverdue }: FollowUpStatusLabelProps) {
  const copy = VISITORS_COPY.followUps;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>{copy.statusLabels[status]}</span>
      {isOverdue ? (
        <span className="inline-flex items-center gap-1 font-semibold text-destructive-text">
          <Icon name="circle-alert" />
          {copy.overdue}
        </span>
      ) : null}
    </span>
  );
}
