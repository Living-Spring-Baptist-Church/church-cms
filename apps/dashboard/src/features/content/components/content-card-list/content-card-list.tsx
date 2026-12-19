import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import type { ContentSummary } from "@core/types/content.types";
import { ContentStatusBadge } from "@features/content/components/content-status-badge/content-status-badge";
import {
  contentItemHref,
  describeStaffReference,
  getContentDisplayState,
} from "@helpers/content.utils";
import { formatShortDateTime } from "@helpers/date.utils";

type ContentCardListProps = {
  rows: readonly ContentSummary[];
  viewerId: string;
  timeZone: string;
  nowIso: string;
};

export function ContentCardList({ rows, viewerId, timeZone, nowIso }: ContentCardListProps) {
  const { columns, notScheduled } = CONTENT_COPY.list;
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {rows.map((row) => (
        <li key={row.id}>
          <Card>
            <CardHeader className="gap-2">
              <div className="flex items-start justify-between gap-3">
                <CardTitle as="h2" className="text-base">
                  <Link href={contentItemHref(row.id)} className="text-link underline">
                    {row.title}
                  </Link>
                </CardTitle>
                <ContentStatusBadge state={getContentDisplayState(row, nowIso)} />
              </div>
              <p className="text-sm text-muted-foreground">{CONTENT_COPY.kinds[row.kind]}</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
              <p>
                {columns.author}:{" "}
                {describeStaffReference({
                  staffId: row.authorId,
                  staffName: row.authorName,
                  viewerId,
                })}
              </p>
              <p>
                {columns.publishAt}:{" "}
                {row.publishAt === null
                  ? notScheduled
                  : formatShortDateTime(row.publishAt, timeZone)}
              </p>
              <p>
                {columns.updatedAt}: {formatShortDateTime(row.updatedAt, timeZone)}
              </p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
