import type { Metadata } from "next";

import { ARCHIVED_MEMBER_ROLES, MEMBER_LIST_ROLES, hasRole } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import {
  fetchMemberListPage,
  loadMemberFilterOptions,
} from "@core/services/members/members.service";
import { MemberListError, MemberListResults, MemberSearchForm } from "@features/members/components";
import {
  parseMemberListQuery,
  toUrlSearchParams,
  type NextSearchParams,
} from "@helpers/members.utils";

export const metadata: Metadata = { title: MEMBERS_COPY.pageTitle };

type MembersPageProps = {
  searchParams: Promise<NextSearchParams>;
};

/** MEM-04 and MEM-06: the member list with search and filters. RLS decides who appears for each role. */
export default async function MembersPage({ searchParams }: MembersPageProps) {
  const { profile, client } = await requireRole(MEMBER_LIST_ROLES);
  const canSeeArchived = hasRole(profile.roles, ARCHIVED_MEMBER_ROLES);
  const query = parseMemberListQuery(toUrlSearchParams(await searchParams), { canSeeArchived });
  const [optionsResult, pageResult] = await Promise.all([
    loadMemberFilterOptions(client),
    fetchMemberListPage(client, query),
  ]);
  // Partial data (frontend.md §15): if the choices fail, the list still shows and those selects say so.
  const filterOptions = optionsResult.ok ? optionsResult.data : null;
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="members-heading" className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="members-heading" className="text-2xl font-semibold text-primary">
            {MEMBERS_COPY.heading}
          </h1>
          <p className="text-muted-foreground">{MEMBERS_COPY.description}</p>
        </header>
        <MemberSearchForm
          filters={query.filters}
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
