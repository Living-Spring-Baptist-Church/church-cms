import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { MemberListSkeleton } from "@features/members/components";

const SKELETON_FILTER_KEYS = ["status", "auxiliary", "area", "archived"] as const;

/** Mirrors the members page: heading, the search box with its button, the filters, then the list. */
export default function MembersLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-11 w-full max-w-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {SKELETON_FILTER_KEYS.map((filterKey) => (
            <Skeleton key={filterKey} className="h-11 w-full" />
          ))}
        </div>
        <div aria-hidden="true" className="min-h-11" />
      </div>
      <MemberListSkeleton />
    </main>
  );
}
