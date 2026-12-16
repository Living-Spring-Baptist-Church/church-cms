import { EmptyState } from "@lbc/ui";

import { OVERVIEW_COPY } from "@core/copy/overview.copy";
import { MEMBER_CHART_ORDER, MEMBER_CHARTS } from "@core/data/overview.data";
import type { Result } from "@core/errors/app-error";
import type { MemberStatistics as MemberStatisticsData } from "@core/types/overview.types";
import { MemberGroupChart } from "@features/overview/components/member-group-chart/member-group-chart";
import { MemberStatCards } from "@features/overview/components/member-stat-cards/member-stat-cards";
import { OverviewCardError } from "@features/overview/components/overview-card-error/overview-card-error";
import { hasNoCountedPeople } from "@helpers/overview.utils";

type MemberStatisticsProps = {
  result: Result<MemberStatisticsData>;
};

const HEADING_ID = "member-statistics-heading";

function MemberStatisticsBody({ result }: MemberStatisticsProps) {
  if (!result.ok) {
    return <OverviewCardError message={result.error.message} />;
  }
  const statistics = result.data;
  if (hasNoCountedPeople(statistics)) {
    return <EmptyState variant="compact" message={OVERVIEW_COPY.memberStatistics.noPeople} />;
  }
  return (
    <>
      <MemberStatCards counts={statistics.counts} monthStartsOn={statistics.monthStartsOn} />
      <ul className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {MEMBER_CHART_ORDER.map((chartId) => (
          <li key={chartId} className="min-w-0">
            <MemberGroupChart config={MEMBER_CHARTS[chartId]} chart={statistics.charts[chartId]} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** OVR-01: the member number cards and charts, counting only the people the signed-in user may read. */
export function MemberStatistics({ result }: MemberStatisticsProps) {
  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-4">
      <h2 id={HEADING_ID} className="text-lg font-semibold text-primary">
        {OVERVIEW_COPY.memberStatistics.heading}
      </h2>
      <MemberStatisticsBody result={result} />
    </section>
  );
}
