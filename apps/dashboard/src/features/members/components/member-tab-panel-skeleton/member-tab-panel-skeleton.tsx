import { Skeleton } from "@lbc/ui";

const SKELETON_CARD_KEYS = ["first", "second"] as const;
const SKELETON_ROW_KEYS = ["first", "second", "third", "fourth"] as const;

/** Stands in for a tab's cards while the tab loads. */
export function MemberTabPanelSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-6 lg:grid-cols-2">
      {SKELETON_CARD_KEYS.map((cardKey) => (
        <div key={cardKey} className="flex flex-col gap-4 rounded-xl border border-border p-6">
          <Skeleton className="h-6 w-32" />
          {SKELETON_ROW_KEYS.map((rowKey) => (
            <Skeleton key={rowKey} className="h-5 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}
