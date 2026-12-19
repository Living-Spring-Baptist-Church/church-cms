import { Skeleton } from "@lbc/ui";

const SKELETON_ROW_COUNT = 5;
const SKELETON_ROWS = Array.from({ length: SKELETON_ROW_COUNT }, (_unused, index) => index);

export function ContentListSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      {SKELETON_ROWS.map((rowKey) => (
        <Skeleton key={rowKey} className="h-14 w-full rounded-md" />
      ))}
    </div>
  );
}
