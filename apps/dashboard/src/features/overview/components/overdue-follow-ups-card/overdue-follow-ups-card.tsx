import Link from "next/link";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { Result } from "@core/errors/app-error";
import { OverviewCard } from "@features/overview/components/overview-card/overview-card";
import { OverviewCardError } from "@features/overview/components/overview-card-error/overview-card-error";
import { formatCount } from "@helpers/overview.utils";
import { buildFollowUpListHref } from "@helpers/visitors.utils";

type OverdueFollowUpsCardProps = {
  result: Result<number>;
};

/** MEM-02 on the Dashboard: how many follow-ups are past due, linking to that filtered list. */
export function OverdueFollowUpsCard({ result }: OverdueFollowUpsCardProps) {
  const copy = VISITORS_COPY.overdueCard;
  return (
    <OverviewCard title={copy.title}>
      {result.ok ? (
        <div className="flex flex-col gap-2">
          <p className="text-3xl font-semibold text-primary">{formatCount(result.data)}</p>
          <p className="text-sm text-muted-foreground">{copy.caption(result.data)}</p>
          <Link
            href={buildFollowUpListHref({ filter: "overdue", after: null })}
            className="flex min-h-11 items-center self-start text-sm text-link underline-offset-4 hover:underline"
          >
            {copy.link}
          </Link>
        </div>
      ) : (
        <OverviewCardError message={result.error.message} />
      )}
    </OverviewCard>
  );
}
