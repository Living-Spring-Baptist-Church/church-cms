"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { SelectField } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  DEFAULT_MEMBER_PAGE_SIZE,
  MEMBER_LIST_PARAMS,
  MEMBER_PAGE_SIZE_OPTIONS,
  MEMBER_PAGE_SIZES,
} from "@core/data/members.data";
import type { MemberListQuery } from "@core/types/members.types";
import { buildMemberListHref } from "@helpers/members.utils";
import { clampPageSize } from "@helpers/pagination.utils";

type MemberPageSizeSelectProps = {
  /** The list as the URL has it; a new size keeps the search and filters and starts at page 1. */
  query: MemberListQuery;
};

/** Rows per page (10, 20 or 30). The choice goes into the URL, so it survives a reload or a shared link. */
export function MemberPageSizeSelect({ query }: MemberPageSizeSelectProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shownPageSize, showPageSize] = useOptimistic(query.pageSize);
  return (
    <SelectField
      layout="inline"
      name={MEMBER_LIST_PARAMS.pageSize}
      label={MEMBERS_COPY.pagination.pageSize}
      options={MEMBER_PAGE_SIZE_OPTIONS}
      value={String(shownPageSize)}
      onChange={(event) => {
        const pageSize = clampPageSize(
          event.target.value,
          MEMBER_PAGE_SIZES,
          DEFAULT_MEMBER_PAGE_SIZE,
        );
        startTransition(() => {
          showPageSize(pageSize);
          router.push(buildMemberListHref({ ...query, page: 1, pageSize }), { scroll: false });
        });
      }}
    />
  );
}
