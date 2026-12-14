import { Skeleton } from "@lbc/ui";

const SKELETON_ROW_KEYS = ["first", "second", "third", "fourth", "fifth", "sixth"] as const;

/** Mirrors the list while it loads: the count, then rows on wide screens and cards on phones. */
export function MemberListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-5 w-40" />
      <ul className="hidden flex-col gap-1 lg:flex">
        {SKELETON_ROW_KEYS.map((rowKey) => (
          <li key={rowKey}>
            <Skeleton className="h-11 w-full" />
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-3 lg:hidden">
        {SKELETON_ROW_KEYS.map((cardKey) => (
          <li key={cardKey}>
            <Skeleton className="h-40 w-full rounded-xl" />
          </li>
        ))}
      </ul>
    </div>
  );
}
