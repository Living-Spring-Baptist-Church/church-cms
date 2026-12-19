import Link from "next/link";

import { Button } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import type { ContentListQuery } from "@core/types/content.types";
import { buildContentListHref } from "@helpers/content.utils";

type ContentListFooterProps = {
  query: ContentListQuery;
  nextCursor: string | null;
};

/** Cursor navigation controls for the content list. */
export function ContentListFooter({ query, nextCursor }: ContentListFooterProps) {
  const { paginationLabel, firstPage, nextPage } = CONTENT_COPY.list;
  if (nextCursor === null && query.after === null) {
    return null;
  }
  const firstHref = buildContentListHref({ kind: query.kind, status: query.status, after: null });
  const nextHref =
    nextCursor === null
      ? null
      : buildContentListHref({ kind: query.kind, status: query.status, after: nextCursor });
  return (
    <nav aria-label={paginationLabel} className="flex flex-wrap items-center gap-3">
      {query.after === null ? null : (
        <Button asChild variant="outline">
          <Link href={firstHref}>{firstPage}</Link>
        </Button>
      )}
      {nextHref === null ? null : (
        <Button asChild variant="outline">
          <Link href={nextHref}>{nextPage}</Link>
        </Button>
      )}
    </nav>
  );
}
