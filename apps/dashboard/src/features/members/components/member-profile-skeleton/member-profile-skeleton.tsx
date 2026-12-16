import { Skeleton } from "@lbc/ui";

const SKELETON_CARD_KEYS = ["details", "household"] as const;
const SKELETON_ROW_KEYS = ["first", "second", "third", "fourth", "fifth"] as const;

/** Mirrors the profile: back link, name and actions, the two detail cards, then recent attendance. */
export function MemberProfileSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-5 w-32" />
        <div className="flex flex-col gap-4 sm:flex-row sm:justify-between">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-11 w-44" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {SKELETON_CARD_KEYS.map((cardKey) => (
          <div key={cardKey} className="flex flex-col gap-4 rounded-xl border border-border p-6">
            <Skeleton className="h-6 w-32" />
            {SKELETON_ROW_KEYS.map((rowKey) => (
              <Skeleton key={rowKey} className="h-5 w-full" />
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 rounded-xl border border-border p-6">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}
