import Link from "next/link";

import { Button, EmptyState } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import { ROUTES } from "@core/data/routes.data";
import type { ContentSummary } from "@core/types/content.types";
import { ContentCardList } from "@features/content/components/content-card-list/content-card-list";
import { ContentTable } from "@features/content/components/content-table/content-table";

type ContentListProps = {
  rows: readonly ContentSummary[];
  viewerId: string;
  timeZone: string;
  nowIso: string;
  isFiltered: boolean;
};

/** Responsive list of content items with empty state handling. */
export function ContentList({ rows, viewerId, timeZone, nowIso, isFiltered }: ContentListProps) {
  const copy = CONTENT_COPY.list;
  if (rows.length === 0) {
    return (
      <EmptyState message={isFiltered ? copy.emptyFiltered : copy.empty}>
        {isFiltered ? null : (
          <Button asChild>
            <Link href={ROUTES.contentNew}>{copy.newItem}</Link>
          </Button>
        )}
      </EmptyState>
    );
  }
  return (
    <>
      <ContentCardList rows={rows} viewerId={viewerId} timeZone={timeZone} nowIso={nowIso} />
      <ContentTable rows={rows} viewerId={viewerId} timeZone={timeZone} nowIso={nowIso} />
    </>
  );
}
