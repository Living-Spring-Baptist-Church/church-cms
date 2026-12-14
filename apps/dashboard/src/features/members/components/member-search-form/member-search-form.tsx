"use client";

import Link from "next/link";

import { Button, FormField, Icon } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  EMPTY_MEMBER_LIST_FILTERS,
  MEMBER_LIST_PARAMS,
  MEMBER_SEARCH_MAX_LENGTH,
} from "@core/data/members.data";
import { ROUTES } from "@core/data/routes.data";
import type {
  MemberFilterOptions,
  MemberListFilters,
  MemberPageSize,
} from "@core/types/members.types";
import { MemberFilterFields } from "@features/members/components/member-filter-fields/member-filter-fields";
import { buildMemberListHref, hasActiveFilters } from "@helpers/members.utils";

import { useMemberListNavigation } from "./use-member-list-navigation";

type MemberSearchFormProps = {
  /** The filters in the URL, read on the server. */
  filters: MemberListFilters;
  /** The rows per page in the URL: a new search keeps it. */
  pageSize: MemberPageSize;
  /** Null when the auxiliary and area choices could not load. */
  options: MemberFilterOptions | null;
  canSeeArchived: boolean;
};

/**
 * One search box with its Search button joined on, then the filters (MEM-04). Results follow as you
 * type. The form is also marked up as a plain GET to /members with named fields, as progressive markup
 * only: the dashboard streams its pages, so it does not work end to end without JavaScript.
 */
export function MemberSearchForm({
  filters,
  pageSize,
  options,
  canSeeArchived,
}: MemberSearchFormProps) {
  const { draft, isPending, changeSearch, changeFilter, submit, clearAll } =
    useMemberListNavigation(filters, pageSize);
  const hasFilters = hasActiveFilters(draft);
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
        <div className="max-w-2xl">
          <FormField
            type="search"
            name={MEMBER_LIST_PARAMS.search}
            label={MEMBERS_COPY.search.label}
            hint={MEMBERS_COPY.search.hint}
            placeholder={MEMBERS_COPY.search.placeholder}
            startIcon="search"
            endAddon={<Button type="submit">{MEMBERS_COPY.search.submit}</Button>}
            value={draft.search}
            maxLength={MEMBER_SEARCH_MAX_LENGTH}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => {
              changeSearch(event.target.value);
            }}
          />
        </div>
        <MemberFilterFields
          filters={draft}
          options={options}
          canSeeArchived={canSeeArchived}
          onChange={changeFilter}
        />
        {/* Always here at one button's height, so typing or filtering never moves the list. */}
        <div className="flex min-h-11 flex-wrap items-center gap-3">
          {hasFilters ? (
            <Button asChild variant="outline">
              <Link
                href={buildMemberListHref({
                  filters: EMPTY_MEMBER_LIST_FILTERS,
                  page: 1,
                  pageSize,
                })}
                onClick={clearAll}
              >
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
