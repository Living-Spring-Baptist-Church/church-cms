import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";

const SKELETON_FIELD_KEYS = ["name", "logo", "currency", "time-zone", "finance-mode"] as const;

/** Mirrors the church profile page: section links, heading, then the form fields. */
export default function ChurchSettingsLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <Skeleton className="h-11 w-64" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <ul className="flex max-w-xl flex-col gap-6">
        {SKELETON_FIELD_KEYS.map((fieldKey) => (
          <li key={fieldKey} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-11 w-full" />
          </li>
        ))}
      </ul>
      <Skeleton className="h-11 w-32" />
    </main>
  );
}
