import type { Metadata } from "next";

import { ErrorState } from "@lbc/ui";

import { VISITOR_CARE_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { saveFollowUpAction } from "@core/services/visitors/visitors.actions";
import {
  fetchFollowUpAssignees,
  fetchFollowUpPage,
} from "@core/services/visitors/visitors.service";
import { FollowUpFilterNav, FollowUpList, FollowUpListFooter } from "@features/visitors/components";
import { toChurchIsoDate } from "@helpers/date.utils";
import { toUrlSearchParams, type NextSearchParams } from "@helpers/members.utils";
import { buildFollowUpListHref, parseFollowUpListQuery } from "@helpers/visitors.utils";

export const metadata: Metadata = { title: VISITORS_COPY.followUps.pageTitle };

type FollowUpsPageProps = {
  searchParams: Promise<NextSearchParams>;
};

/** MEM-02: every follow-up the visitor care roles may see, filtered by status, earliest due first. */
export default async function FollowUpsPage({ searchParams }: FollowUpsPageProps) {
  const { client } = await requireRole(VISITOR_CARE_ROLES);
  const query = parseFollowUpListQuery(toUrlSearchParams(await searchParams));
  const today = toChurchIsoDate(new Date());
  const [pageResult, assigneesResult] = await Promise.all([
    fetchFollowUpPage(client, query, today),
    fetchFollowUpAssignees(client),
  ]);
  const copy = VISITORS_COPY.followUps;
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="follow-ups-heading" className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="follow-ups-heading" className="text-2xl font-semibold text-primary">
            {copy.heading}
          </h1>
          <p className="text-muted-foreground">{copy.description}</p>
        </header>
        <FollowUpFilterNav currentFilter={query.filter} />
        {pageResult.ok ? (
          <>
            <FollowUpList
              rows={pageResult.data.rows}
              showsVisitor
              emptyMessage={query.filter === "all" ? copy.empty : copy.emptyFiltered}
              assignees={assigneesResult.ok ? assigneesResult.data : null}
              saveFollowUp={saveFollowUpAction}
            />
            <FollowUpListFooter query={query} nextCursor={pageResult.data.nextCursor} />
          </>
        ) : (
          <ErrorState
            title={copy.errorTitle}
            titleAs="h2"
            message={pageResult.error.message}
            retryLabel={copy.retry}
            retryHref={buildFollowUpListHref(query)}
          />
        )}
      </section>
    </main>
  );
}
