import Link from "next/link";

import { Pagination, cn } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberListQuery } from "@core/types/members.types";
import { MemberPageSizeSelect } from "@features/members/components/member-page-size-select/member-page-size-select";
import { buildMemberListHref, memberListPageQuery } from "@helpers/members.utils";

type MemberListFooterProps = {
  query: MemberListQuery;
  pageCount: number;
  /** "Showing 11 to 20 of 41 entries". Screen readers hear it from the results status instead. */
  summary: string;
  className?: string;
};

/** Under the list: the shown range on one side, rows per page and the numbered pages on the other. */
export function MemberListFooter({ query, pageCount, summary, className }: MemberListFooterProps) {
  return (
    <footer
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-card px-3 py-3",
        className,
      )}
    >
      <p aria-hidden="true" className="text-sm text-muted-foreground">
        {summary}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <MemberPageSizeSelect query={query} />
        <Pagination
          currentPage={query.page}
          pageCount={pageCount}
          getPageHref={(page) => buildMemberListHref(memberListPageQuery(query, page))}
          labels={MEMBERS_COPY.pagination}
          linkComponent={Link}
        />
      </div>
    </footer>
  );
}
