import { Card, CardContent, CardHeader, Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { MemberStatisticsSkeleton } from "@features/overview/components";

/**
 * Mirrors the overview inside the shell: a heading, quick actions, the member numbers and charts, then
 * last Sunday's attendance. Shown while a page's data loads.
 */
export default function DashboardLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <Skeleton className="h-8 w-40" />
      <div className="flex gap-3">
        <Skeleton className="h-11 w-40" />
        <Skeleton className="h-11 w-40" />
      </div>
      <MemberStatisticsSkeleton />
      <ul className="grid gap-6 lg:grid-cols-2">
        <li>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-1/2" />
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </CardContent>
          </Card>
        </li>
      </ul>
    </main>
  );
}
