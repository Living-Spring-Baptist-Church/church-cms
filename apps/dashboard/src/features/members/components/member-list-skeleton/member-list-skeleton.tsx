import { Skeleton } from "@lbc/ui";

const SKELETON_ROW_KEYS = ["first", "second", "third", "fourth", "fifth", "sixth"] as const;

/**
 * Mirrors the list while it loads: the bordered table with its shaded header on wide screens, bordered
 * cards on phones, then the footer with the range, rows per page and pages.
 */
export function MemberListSkeleton() {
  return (
    <div className="flex flex-col gap-3 lg:gap-0 lg:rounded-md lg:border lg:border-border">
      <div className="hidden flex-col lg:flex">
        <Skeleton className="h-11 w-full rounded-b-none" />
        <ul className="flex flex-col gap-1 p-3">
          {SKELETON_ROW_KEYS.map((rowKey) => (
            <li key={rowKey}>
              <Skeleton className="h-10 w-full" />
            </li>
          ))}
        </ul>
      </div>
      <ul className="flex flex-col gap-3 lg:hidden">
        {SKELETON_ROW_KEYS.map((cardKey) => (
          <li key={cardKey}>
            <Skeleton className="h-40 w-full" />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3 lg:rounded-t-none lg:border-x-0 lg:border-b-0">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-11 w-64" />
      </div>
    </div>
  );
}
