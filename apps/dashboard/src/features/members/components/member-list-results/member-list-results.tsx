import Link from "next/link";

import { Button, EmptyState, cn } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { ROUTES } from "@core/data/routes.data";
import type { MemberListPage, MemberListQuery } from "@core/types/members.types";
import { MemberCardList } from "@features/members/components/member-card-list/member-card-list";
import { MemberListPagination } from "@features/members/components/member-list-pagination/member-list-pagination";
import { MemberTable } from "@features/members/components/member-table/member-table";
import {
  buildMemberListHref,
  describeShownRows,
  firstPageQuery,
  firstRowNumberOf,
  hasActiveFilters,
  nextPageQuery,
  previousPageQuery,
} from "@helpers/members.utils";

type MemberListResultsProps = {
  query: MemberListQuery;
  page: MemberListPage;
};

function linksFor(query: MemberListQuery, { hasNextPage, endCursor }: MemberListPage) {
  const isFirstPage = query.cursors.length === 0;
  return {
    previousHref: isFirstPage ? null : buildMemberListHref(previousPageQuery(query)),
    nextHref:
      hasNextPage && endCursor !== null
        ? buildMemberListHref(nextPageQuery(query, endCursor))
        : null,
  };
}

type EmptyResults = {
  readonly message: string;
  readonly action: { readonly href: string; readonly label: string } | null;
};

/** Why the page is empty, and the one next step that helps. */
function describeEmptyResults(query: MemberListQuery): EmptyResults {
  if (query.cursors.length > 0) {
    // Records can be archived or change between pages, so a later page can come back empty.
    return {
      message: MEMBERS_COPY.emptyLaterPage,
      action: {
        href: buildMemberListHref(firstPageQuery(query)),
        label: MEMBERS_COPY.error.restart,
      },
    };
  }
  if (hasActiveFilters(query.filters)) {
    return {
      message: MEMBERS_COPY.empty,
      action: { href: ROUTES.members, label: MEMBERS_COPY.filters.clearAll },
    };
  }
  return { message: MEMBERS_COPY.emptyWithoutFilters, action: null };
}

/**
 * The list itself: a polite count, then a table on wide screens and cards on phones, then paging.
 * The count stays in the same place for every result, so screen readers hear each new one.
 */
export function MemberListResults({ query, page }: MemberListResultsProps) {
  const isEmpty = page.rows.length === 0;
  const emptyResults = describeEmptyResults(query);
  const statusText = isEmpty
    ? emptyResults.message
    : describeShownRows({
        firstRow: firstRowNumberOf(query),
        rowCount: page.rows.length,
        hasNextPage: page.hasNextPage,
      });
  const { previousHref, nextHref } = linksFor(query, page);
  return (
    <section aria-labelledby="member-results-heading" className="flex flex-col gap-4">
      <h2 id="member-results-heading" className="sr-only">
        {MEMBERS_COPY.resultsHeading}
      </h2>
      <p
        role="status"
        aria-live="polite"
        className={cn("text-sm font-medium", isEmpty && "sr-only")}
      >
        {statusText}
      </p>
      {isEmpty ? (
        <EmptyState message={emptyResults.message}>
          {emptyResults.action === null ? null : (
            <Button asChild variant="outline" className="self-start">
              <Link href={emptyResults.action.href}>{emptyResults.action.label}</Link>
            </Button>
          )}
        </EmptyState>
      ) : (
        <>
          <div className="hidden lg:block">
            <MemberTable rows={page.rows} />
          </div>
          <div className="lg:hidden">
            <MemberCardList rows={page.rows} />
          </div>
        </>
      )}
      <MemberListPagination previousHref={previousHref} nextHref={nextHref} />
    </section>
  );
}
