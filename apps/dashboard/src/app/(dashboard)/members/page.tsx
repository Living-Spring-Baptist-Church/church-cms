import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@lbc/ui";

import {
  ARCHIVED_MEMBER_ROLES,
  MEMBER_LIST_ROLES,
  MEMBER_WRITE_ROLES,
  hasRole,
} from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import {
  fetchMemberListPage,
  loadMemberFilterOptions,
} from "@core/services/members/members.service";
import { createVisitorAction } from "@core/services/visitors/visitors.actions";
import { MemberListError, MemberListResults, MemberSearchForm } from "@features/members/components";
import { NewVisitorDialog } from "@features/visitors/components";
import {
  buildMemberListHref,
  findPageOutOfRange,
  memberListPageQuery,
  parseMemberListQuery,
  toUrlSearchParams,
  type NextSearchParams,
} from "@helpers/members.utils";

export const metadata: Metadata = { title: MEMBERS_COPY.pageTitle };

type MembersPageProps = {
  searchParams: Promise<NextSearchParams>;
};

/**
 * MEM-04 and MEM-06: the member list with search, filters and numbered pages. RLS decides who appears
 * for each role. A page past the end redirects to the last page, or to page 1 when nothing matches.
 */
export default async function MembersPage({ searchParams }: MembersPageProps) {
  const { profile, client } = await requireRole(MEMBER_LIST_ROLES);
  const canSeeArchived = hasRole(profile.roles, ARCHIVED_MEMBER_ROLES);
  const query = parseMemberListQuery(toUrlSearchParams(await searchParams), { canSeeArchived });
  const [optionsResult, pageResult] = await Promise.all([
    loadMemberFilterOptions(client),
    fetchMemberListPage(client, query),
  ]);
  const pageOutOfRange = pageResult.ok
    ? findPageOutOfRange(query, pageResult.data.totalCount)
    : null;
  if (pageOutOfRange !== null) {
    redirect(buildMemberListHref(memberListPageQuery(query, pageOutOfRange)));
  }
  // Partial data (frontend.md §15): if the choices fail, the list still shows and those selects say so.
  const filterOptions = optionsResult.ok ? optionsResult.data : null;
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="members-heading" className="flex flex-col gap-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2">
            <h1 id="members-heading" className="text-2xl font-semibold text-primary">
              {MEMBERS_COPY.heading}
            </h1>
            <p className="text-muted-foreground">{MEMBERS_COPY.description}</p>
          </div>
          {hasRole(profile.roles, MEMBER_WRITE_ROLES) ? (
            <div className="flex flex-wrap gap-3">
              <Button asChild className="self-start">
                <Link href={ROUTES.membersNew}>{MEMBERS_COPY.newMember}</Link>
              </Button>
              <NewVisitorDialog createVisitor={createVisitorAction} buttonVariant="outline" />
            </div>
          ) : null}
        </header>
        <MemberSearchForm
          filters={query.filters}
          pageSize={query.pageSize}
          options={filterOptions}
          canSeeArchived={canSeeArchived}
        />
        {pageResult.ok ? (
          <MemberListResults query={query} page={pageResult.data} />
        ) : (
          <MemberListError message={pageResult.error.message} query={query} />
        )}
      </section>
    </main>
  );
}
