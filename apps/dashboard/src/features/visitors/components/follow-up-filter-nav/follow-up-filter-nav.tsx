import Link from "next/link";

import { cn } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { FOLLOW_UP_FILTERS } from "@core/data/visitors.data";
import type { FollowUpFilter } from "@core/types/visitors.types";
import { buildFollowUpListHref } from "@helpers/visitors.utils";

type FollowUpFilterNavProps = {
  currentFilter: FollowUpFilter;
};

/** The status filter as links, so it is in the URL and works with the back button. */
export function FollowUpFilterNav({ currentFilter }: FollowUpFilterNavProps) {
  const copy = VISITORS_COPY.followUps;
  return (
    <nav aria-label={copy.filterLabel}>
      <ul className="flex flex-wrap gap-2">
        {FOLLOW_UP_FILTERS.map((filter) => {
          const isCurrent = filter === currentFilter;
          return (
            <li key={filter}>
              <Link
                href={buildFollowUpListHref({ filter, after: null })}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-full border border-border px-4 text-sm",
                  isCurrent
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "bg-card text-foreground hover:bg-secondary",
                )}
              >
                {copy.filterLabels[filter]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
