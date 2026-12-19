import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";

export default function NewContentLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-busy="true" className="flex max-w-3xl flex-col gap-6">
        <Skeleton className="h-8 w-56 rounded-md" />
        <Skeleton className="h-11 w-full rounded-md" />
        <Skeleton className="h-11 w-full rounded-md" />
        <Skeleton className="h-56 w-full rounded-md" />
      </section>
    </main>
  );
}
