import { Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { ContentListSkeleton } from "@features/content/components";

export default function ContentLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-busy="true" className="flex flex-col gap-6">
        <Skeleton className="h-8 w-40 rounded-md" />
        <Skeleton className="h-11 w-full max-w-xl rounded-full" />
        <ContentListSkeleton />
      </section>
    </main>
  );
}
