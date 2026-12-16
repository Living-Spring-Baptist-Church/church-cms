import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";

const SKELETON_ROW_IDS = ["first", "second", "third", "fourth"] as const;
const SKELETON_FILTER_IDS = ["all", "overdue", "pending", "contacted", "done"] as const;

/** The follow-ups page while it loads: heading, filter links and rows where the list will render. */
export function FollowUpListSkeleton() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME} aria-busy="true">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <ul className="flex flex-wrap gap-2">
          {SKELETON_FILTER_IDS.map((filterId) => (
            <li key={filterId}>
              <Skeleton className="h-11 w-24 rounded-full" />
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-3">
          {SKELETON_ROW_IDS.map((rowId) => (
            <li key={rowId}>
              <Skeleton className="h-24 w-full" />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
