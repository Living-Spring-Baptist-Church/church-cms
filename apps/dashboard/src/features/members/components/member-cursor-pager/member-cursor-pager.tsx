import Link from "next/link";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";

type MemberCursorPagerProps = {
  /** What the pages belong to, for the navigation's name, for example "Activity". */
  sectionName: string;
  /** Link back to the newest page, or null when this is the newest page. */
  newestHref: string | null;
  /** Link to the next, older page, or null on the last page. */
  olderHref: string | null;
};

const PAGER_LINK_CLASS_NAME =
  "flex min-h-11 items-center rounded-md px-3 text-sm text-link underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** Newest-first lists read with a cursor go one way: older, or back to the newest. */
export function MemberCursorPager({ sectionName, newestHref, olderHref }: MemberCursorPagerProps) {
  if (newestHref === null && olderHref === null) {
    return null;
  }
  const copy = MEMBER_PROFILE_COPY.pages;
  return (
    <nav aria-label={copy.label(sectionName)} className="flex flex-wrap justify-between gap-3">
      {newestHref === null ? (
        <span />
      ) : (
        <Link href={newestHref} scroll={false} className={PAGER_LINK_CLASS_NAME}>
          {copy.newer}
        </Link>
      )}
      {olderHref === null ? null : (
        <Link href={olderHref} scroll={false} className={PAGER_LINK_CLASS_NAME}>
          {copy.older}
        </Link>
      )}
    </nav>
  );
}
