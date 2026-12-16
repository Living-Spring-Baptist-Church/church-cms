import { Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, cn } from "@lbc/ui";

import { OVERVIEW_COPY } from "@core/copy/overview.copy";
import type { MemberChartConfig } from "@core/data/overview.data";
import type { MemberChart, MemberChartBar } from "@core/types/overview.types";
import { formatCount } from "@helpers/overview.utils";

type MemberGroupChartProps = {
  config: MemberChartConfig;
  chart: MemberChart;
};

type BarRowProps = {
  bar: MemberChartBar;
};

/**
 * One bar per group, in one brand hue. "Other" and the unassigned group are quiet grey, so the
 * named groups lead. The name and the number are text, so the list reads the same without the bars.
 */
function BarRow({ bar }: BarRowProps) {
  const isNamedGroup = bar.kind === "group";
  return (
    <li className="flex flex-col gap-1">
      <span
        className={cn(
          "text-sm wrap-anywhere",
          isNamedGroup ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {bar.label}
      </span>
      <div className="flex items-center gap-3">
        <div aria-hidden="true" className="flex-1">
          <div
            data-slot="chart-bar"
            className={cn(
              "h-3 min-w-1 rounded-r-bar",
              isNamedGroup ? "bg-chart-bar" : "bg-chart-bar-recessive",
            )}
            style={{ width: `${String(bar.widthPercent)}%` }}
          />
        </div>
        <span className="min-w-10 text-right text-sm font-medium text-foreground tabular-nums">
          {formatCount(bar.memberCount)}
        </span>
      </div>
    </li>
  );
}

/** A members-per-group chart (OVR-01) as a card: horizontal bars, largest first, each labelled. */
export function MemberGroupChart({ config, chart }: MemberGroupChartProps) {
  const titleId = `member-chart-${config.id}-title`;
  const hasBars = chart.bars.length > 0;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle as="h3" id={titleId}>
          {config.title}
        </CardTitle>
        {config.note === null ? null : <CardDescription>{config.note}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {hasBars ? (
          <ul aria-labelledby={titleId} className="flex flex-col gap-3">
            {chart.bars.map((bar) => (
              <BarRow key={bar.key} bar={bar} />
            ))}
          </ul>
        ) : (
          <EmptyState variant="compact" message={OVERVIEW_COPY.memberCharts.noGroups} />
        )}
        {chart.isPartial ? (
          <p className="text-xs text-muted-foreground">{OVERVIEW_COPY.memberCharts.partial}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
