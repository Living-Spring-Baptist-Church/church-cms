import { EmptyState } from "@lbc/ui";

import { OVERVIEW_COPY } from "@core/copy/overview.copy";
import type { OverviewData } from "@core/types/overview.types";
import { LastSundayAttendanceCard } from "@features/overview/components/last-sunday-attendance-card/last-sunday-attendance-card";
import { MemberStatistics } from "@features/overview/components/member-statistics/member-statistics";
import { OverdueFollowUpsCard } from "@features/overview/components/overdue-follow-ups-card/overdue-follow-ups-card";

type OverviewCardsProps = {
  overview: OverviewData;
  /** The church time zone for the service time. */
  timeZone: string;
};

/**
 * The figures the signed-in role may see: the member numbers and charts first, then last Sunday's
 * attendance. A null part was never read, so it is not rendered.
 */
export function OverviewCards({ overview, timeZone }: OverviewCardsProps) {
  const { memberStatistics, lastSundayAttendance, overdueFollowUps } = overview;
  if (memberStatistics === null && lastSundayAttendance === null && overdueFollowUps === null) {
    return <EmptyState message={OVERVIEW_COPY.noCards} />;
  }
  const hasSideCards = lastSundayAttendance !== null || overdueFollowUps !== null;
  return (
    <>
      {memberStatistics === null ? null : <MemberStatistics result={memberStatistics} />}
      {hasSideCards ? (
        <ul className="grid gap-6 lg:grid-cols-2">
          {lastSundayAttendance === null ? null : (
            <li>
              <LastSundayAttendanceCard result={lastSundayAttendance} timeZone={timeZone} />
            </li>
          )}
          {overdueFollowUps === null ? null : (
            <li>
              <OverdueFollowUpsCard result={overdueFollowUps} />
            </li>
          )}
        </ul>
      ) : null}
    </>
  );
}
