"use client";

import Link from "next/link";

import { Button, FormField, Icon } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_LIST_PARAMS, MEMBER_SEARCH_MAX_LENGTH } from "@core/data/members.data";
import { ROUTES } from "@core/data/routes.data";
import type { MemberFilterOptions, MemberListFilters } from "@core/types/members.types";
import { MemberFilterFields } from "@features/members/components/member-filter-fields/member-filter-fields";
import { hasActiveFilters } from "@helpers/members.utils";

import { useMemberListNavigation } from "./use-member-list-navigation";

type MemberSearchFormProps = {
  /** The filters in the URL, read on the server. */
  filters: MemberListFilters;
  /** Null when the auxiliary and area choices could not load. */
  options: MemberFilterOptions | null;
  canSeeArchived: boolean;
};

/**
 * One search box and the filters (MEM-04). Results follow as you type. The form is also marked up as a
 * plain GET to /members with named fields, as progressive markup only: the dashboard streams its pages,
 * so it does not work end to end without JavaScript.
 */
export function MemberSearchForm({ filters, options, canSeeArchived }: MemberSearchFormProps) {
  const { draft, isPending, changeSearch, changeFilter, submit, clearAll } =
    useMemberListNavigation(filters);
  return (
    <search aria-label={MEMBERS_COPY.search.regionLabel}>
      <form
        method="get"
        action={ROUTES.members}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FormField
          type="search"
          name={MEMBER_LIST_PARAMS.search}
          label={MEMBERS_COPY.search.label}
          hint={MEMBERS_COPY.search.hint}
          value={draft.search}
          maxLength={MEMBER_SEARCH_MAX_LENGTH}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => {
            changeSearch(event.target.value);
          }}
        />
        <MemberFilterFields
          filters={draft}
          options={options}
          canSeeArchived={canSeeArchived}
          onChange={changeFilter}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit">
            <Icon name="search" />
            {MEMBERS_COPY.search.submit}
          </Button>
          {hasActiveFilters(draft) ? (
            <Button asChild variant="outline">
              <Link href={ROUTES.members} onClick={clearAll}>
                <Icon name="x" />
                {MEMBERS_COPY.filters.clearAll}
              </Link>
            </Button>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {isPending ? MEMBERS_COPY.search.pending : null}
          </p>
        </div>
      </form>
    </search>
  );
}
