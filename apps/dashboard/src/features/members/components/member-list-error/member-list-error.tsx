import Link from "next/link";

import { Button, ErrorState } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberListQuery } from "@core/types/members.types";
import { buildMemberListHref, firstPageQuery } from "@helpers/members.utils";

type MemberListErrorProps = {
  /** The plain message of the AppError from the global path. Never the technical detail. */
  message: string;
  query: MemberListQuery;
};

/**
 * Shown in place of the list when it could not load. Retry reloads the same page; on a later page it
 * also offers the first page, which gets past a cursor the API could not read.
 */
export function MemberListError({ message, query }: MemberListErrorProps) {
  const isLaterPage = query.cursors.length > 0;
  return (
    <ErrorState
      title={MEMBERS_COPY.error.title}
      titleAs="h2"
      message={message}
      retryLabel={MEMBERS_COPY.error.retry}
      retryHref={buildMemberListHref(query)}
    >
      {isLaterPage ? (
        <Button asChild variant="outline">
          <Link href={buildMemberListHref(firstPageQuery(query))}>
            {MEMBERS_COPY.error.restart}
          </Link>
        </Button>
      ) : null}
    </ErrorState>
  );
}
