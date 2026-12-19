import type { Metadata } from "next";
import Link from "next/link";

import { Button, ErrorState } from "@lbc/ui";

import { CONTENT_EDIT_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { CONTENT_COPY } from "@core/copy/content.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { fetchContentPage } from "@core/services/content/content.service";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import { ContentFilterNav, ContentList, ContentListFooter } from "@features/content/components";
import { buildContentListHref, parseContentListQuery } from "@helpers/content.utils";
import { toUrlSearchParams, type NextSearchParams } from "@helpers/members.utils";

export const metadata: Metadata = { title: CONTENT_COPY.list.pageTitle };

type ContentPageProps = {
  searchParams: Promise<NextSearchParams>;
};

/** CNT-07 (LBC-33): dashboard list of announcements, quotes, pages and weekly activities. */
export default async function ContentPage({ searchParams }: ContentPageProps) {
  const { client, profile } = await requireRole(CONTENT_EDIT_ROLES);
  const query = parseContentListQuery(toUrlSearchParams(await searchParams));
  const [pageResult, timeZone] = await Promise.all([
    fetchContentPage(client, query),
    loadChurchTimeZone(client),
  ]);
  const copy = CONTENT_COPY.list;
  const nowIso = new Date().toISOString();
  const isFiltered = query.kind !== "all" || query.status !== "all";
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="content-heading" className="flex flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h1 id="content-heading" className="text-2xl font-semibold text-primary">
              {copy.heading}
            </h1>
            <p className="text-muted-foreground">{copy.description}</p>
          </div>
          <Button asChild>
            <Link href={ROUTES.contentNew}>{copy.newItem}</Link>
          </Button>
        </header>
        <ContentFilterNav currentKind={query.kind} currentStatus={query.status} />
        {pageResult.ok ? (
          <>
            <ContentList
              rows={pageResult.data.rows}
              viewerId={profile.id}
              timeZone={timeZone}
              nowIso={nowIso}
              isFiltered={isFiltered}
            />
            <ContentListFooter query={query} nextCursor={pageResult.data.nextCursor} />
          </>
        ) : (
          <ErrorState
            title={copy.errorTitle}
            titleAs="h2"
            message={pageResult.error.message}
            retryLabel={copy.retry}
            retryHref={buildContentListHref(query)}
          />
        )}
      </section>
    </main>
  );
}
