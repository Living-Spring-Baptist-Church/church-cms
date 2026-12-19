import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";

const STEPPER_SKELETON_IDS = ["men", "women", "children", "visitors"] as const;
const LIST_SKELETON_IDS = ["first", "second", "third"] as const;

/** Skeleton mirroring /attendance heading, recorder card, and recent services list. */
export function AttendancePageSkeleton() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME} aria-busy="true">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-5 w-80 max-w-full" />
        </div>
        <div className="max-w-lg rounded-lg border border-border bg-card p-6">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-4 w-56" />
            <ul className="flex flex-col gap-3">
              {STEPPER_SKELETON_IDS.map((id) => (
                <li key={id}>
                  <Skeleton className="h-12 w-full" />
                </li>
              ))}
            </ul>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
        <ul className="flex flex-col gap-3">
          {LIST_SKELETON_IDS.map((id) => (
            <li key={id}>
              <Skeleton className="h-16 w-full" />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
