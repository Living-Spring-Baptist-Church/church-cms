import { Badge } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import { CONTENT_STATUS_BADGE_VARIANTS } from "@core/data/content.data";
import type { ContentDisplayState } from "@core/types/content.types";

type ContentStatusBadgeProps = {
  state: ContentDisplayState;
};

/** Displays the workflow or schedule state as a badge whose text carries the meaning. */
export function ContentStatusBadge({ state }: ContentStatusBadgeProps) {
  return (
    <Badge variant={CONTENT_STATUS_BADGE_VARIANTS[state]}>{CONTENT_COPY.statuses[state]}</Badge>
  );
}
