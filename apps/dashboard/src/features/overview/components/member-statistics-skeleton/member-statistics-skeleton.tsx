import { Card, CardContent, CardHeader, Skeleton } from "@lbc/ui";

import { MEMBER_CHART_ORDER, MEMBER_STAT_CARDS } from "@core/data/overview.data";

const SKELETON_BAR_ROWS = ["first", "second", "third", "fourth"] as const;

/** Mirrors the member statistics while they load: a heading, the number cards, then the charts. */
export function MemberStatisticsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-32" />
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {MEMBER_STAT_CARDS.map((card) => (
          <li key={card.id}>
            <Card className="h-full py-4 sm:py-6">
              <CardContent className="flex flex-col gap-2 px-4 sm:px-6">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-9 w-16" />
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      <ul className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {MEMBER_CHART_ORDER.map((chartId) => (
          <li key={chartId}>
            <Card className="h-full">
              <CardHeader>
                <Skeleton className="h-6 w-1/2" />
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {SKELETON_BAR_ROWS.map((rowName) => (
                  <div key={rowName} className="flex flex-col gap-1">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
