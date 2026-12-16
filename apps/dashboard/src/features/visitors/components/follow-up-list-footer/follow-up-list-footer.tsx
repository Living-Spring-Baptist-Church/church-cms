import Link from "next/link";

import { Button } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { FollowUpListQuery } from "@core/types/visitors.types";
import { buildFollowUpListHref } from "@helpers/visitors.utils";

type FollowUpListFooterProps = {
  query: FollowUpListQuery;
  /** The cursor of the next page, or null on the last page. */
  nextCursor: string | null;
};

/** Cursor pages: Next page while more remain, and a way back to the first page once past it. */
export function FollowUpListFooter({ query, nextCursor }: FollowUpListFooterProps) {
  const copy = VISITORS_COPY.followUps;
  if (nextCursor === null && query.after === null) {
    return null;
  }
  return (
    <nav aria-label={copy.paginationLabel} className="flex flex-wrap gap-3">
      {query.after === null ? null : (
        <Button asChild variant="outline">
          <Link href={buildFollowUpListHref({ filter: query.filter, after: null })}>
            {copy.firstPage}
          </Link>
        </Button>
      )}
      {nextCursor === null ? null : (
        <Button asChild variant="outline">
          <Link href={buildFollowUpListHref({ filter: query.filter, after: nextCursor })}>
            {copy.nextPage}
          </Link>
        </Button>
      )}
    </nav>
  );
}
