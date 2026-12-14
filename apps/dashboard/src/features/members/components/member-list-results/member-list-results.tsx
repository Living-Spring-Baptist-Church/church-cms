import Link from "next/link";

import { Button, EmptyState } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListPage, MemberListQuery } from "@core/types/members.types";
import { MemberCardList } from "@features/members/components/member-card-list/member-card-list";
import { MemberListFooter } from "@features/members/components/member-list-footer/member-list-footer";
import { MemberTable } from "@features/members/components/member-table/member-table";
import { buildMemberListHref, describeShownRows, hasActiveFilters } from "@helpers/members.utils";
import { lastPageNumber } from "@helpers/pagination.utils";

type MemberListResultsProps = {
  query: MemberListQuery;
  page: MemberListPage;
};

type EmptyResults = {
  readonly message: string;
  readonly action: { readonly href: string; readonly label: string } | null;
};

/** Why the list is empty, and the one next step that helps. Clearing keeps the chosen page size. */
function describeEmptyResults(query: MemberListQuery): EmptyResults {
  if (hasActiveFilters(query.filters)) {
    return {
      message: MEMBERS_COPY.empty,
      action: {
        href: buildMemberListHref({
          filters: EMPTY_MEMBER_LIST_FILTERS,
          page: 1,
          pageSize: query.pageSize,
        }),
        label: MEMBERS_COPY.filters.clearAll,
      },
    };
  }
  return { message: MEMBERS_COPY.emptyWithoutFilters, action: null };
}

/**
 * The list itself: a bordered table on wide screens and bordered cards on phones, with the shown range,
 * rows per page and numbered pages attached underneath. The polite status stays in the same place for
 * every result, so screen readers hear each new count; the footer shows the same words on screen.
 */
export function MemberListResults({ query, page }: MemberListResultsProps) {
  const isEmpty = page.rows.length === 0;
  const emptyResults = describeEmptyResults(query);
  const statusText = isEmpty ? emptyResults.message : describeShownRows(query, page);
  return (
    <section aria-labelledby="member-results-heading" className="flex flex-col gap-4">
      <h2 id="member-results-heading" className="sr-only">
        {MEMBERS_COPY.resultsHeading}
      </h2>
      <p role="status" aria-live="polite" className="sr-only">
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
        <div className="flex flex-col gap-3 lg:gap-0 lg:rounded-md lg:border lg:border-border lg:bg-card">
          <div className="hidden lg:block">
            <MemberTable rows={page.rows} />
          </div>
          <div className="lg:hidden">
            <MemberCardList rows={page.rows} />
          </div>
          <MemberListFooter
            query={query}
            pageCount={lastPageNumber(page.totalCount, query.pageSize)}
            summary={statusText}
            className="rounded-md border border-border lg:rounded-t-none lg:border-x-0 lg:border-b-0"
          />
        </div>
      )}
    </section>
  );
}
