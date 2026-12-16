import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";

const SKELETON_ROW_KEYS = ["first", "second", "third", "fourth"] as const;

/** Mirrors the staff page: heading and Invite staff button, then the staff table or cards. */
export default function StaffSettingsLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <Skeleton className="h-11 w-64" />
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-11 w-32" />
      </div>
      <Skeleton className="h-6 w-1/4" />
      <ul className="flex flex-col gap-3">
        {SKELETON_ROW_KEYS.map((rowKey) => (
          <li key={rowKey}>
            <Skeleton className="h-24 w-full lg:h-11" />
          </li>
        ))}
      </ul>
    </main>
  );
}
