import Link from "next/link";
import type { ReactNode } from "react";

import { Button, Icon } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";

type MemberListPaginationProps = {
  /** Null on the first page. */
  previousHref: string | null;
  /** Null on the last page. */
  nextHref: string | null;
};

const previousContent = (
  <>
    <Icon name="chevron-left" />
    {MEMBERS_COPY.pagination.previous}
  </>
);

const nextContent = (
  <>
    {MEMBERS_COPY.pagination.next}
    <Icon name="chevron-right" />
  </>
);

type PageLinkProps = {
  href: string | null;
  children: ReactNode;
};

function PageLink({ href, children }: PageLinkProps) {
  if (href === null) {
    return (
      <Button variant="outline" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline">
      <Link href={href}>{children}</Link>
    </Button>
  );
}

/**
 * Previous and Next between pages, always in the same places; the one that does not apply is a disabled
 * button. Hidden when everything fits on one page.
 */
export function MemberListPagination({ previousHref, nextHref }: MemberListPaginationProps) {
  if (previousHref === null && nextHref === null) {
    return null;
  }
  return (
    <nav aria-label={MEMBERS_COPY.pagination.label} className="flex justify-between gap-3">
      <PageLink href={previousHref}>{previousContent}</PageLink>
      <PageLink href={nextHref}>{nextContent}</PageLink>
    </nav>
  );
}
