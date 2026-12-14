import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import {
  EMPTY_MEMBER_LIST_FILTERS,
  MEMBER_SEARCH_DEBOUNCE_MILLISECONDS,
} from "@core/data/members.data";
import type { MemberListFilters, MemberPageSize } from "@core/types/members.types";
import { areFiltersEqual, buildMemberListHref } from "@helpers/members.utils";

type NavigationMode = "push" | "replace";

export type MemberListNavigation = {
  /** What the form shows: the URL's filters, plus whatever is typed but not searched yet. */
  readonly draft: MemberListFilters;
  /** True while a new page of results is on its way. */
  readonly isPending: boolean;
  readonly changeSearch: (search: string) => void;
  readonly changeFilter: (change: Partial<MemberListFilters>) => void;
  readonly submit: () => void;
  /** Forgets the draft and any waiting search, for the clear-all link. */
  readonly clearAll: () => void;
};

function normalise(filters: MemberListFilters): MemberListFilters {
  return { ...filters, search: filters.search.trim() };
}

/**
 * Keeps the search form and the URL in step. Typing searches after a pause: the first search from an
 * unsearched list adds a history entry, so Back returns to the full list, and later keystrokes replace
 * it. A filter change or a submit searches at once and adds one. Every search starts at page 1 and
 * keeps the chosen page size.
 * When the URL changes for another reason (back, forward, a link), the form takes its filters.
 */
export function useMemberListNavigation(
  currentFilters: MemberListFilters,
  pageSize: MemberPageSize,
): MemberListNavigation {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [draft, setDraft] = useState(currentFilters);
  const [seenFilters, setSeenFilters] = useState(currentFilters);
  const [requestedFilters, setRequestedFilters] = useState(currentFilters);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  if (!areFiltersEqual(currentFilters, seenFilters)) {
    setSeenFilters(currentFilters);
    if (!areFiltersEqual(currentFilters, requestedFilters)) {
      setDraft(currentFilters);
      setRequestedFilters(currentFilters);
    }
  }

  useEffect(
    () => () => {
      clearTimeout(searchTimer.current);
    },
    [],
  );

  function navigate(filters: MemberListFilters, mode: NavigationMode): void {
    clearTimeout(searchTimer.current);
    const searchedFilters = normalise(filters);
    setRequestedFilters(searchedFilters);
    const href = buildMemberListHref({ filters: searchedFilters, page: 1, pageSize });
    startTransition(() => {
      router[mode](href, { scroll: false });
    });
  }

  function changeSearch(search: string): void {
    const nextFilters = { ...draft, search };
    setDraft(nextFilters);
    clearTimeout(searchTimer.current);
    const mode: NavigationMode = requestedFilters.search === "" ? "push" : "replace";
    searchTimer.current = setTimeout(() => {
      navigate(nextFilters, mode);
    }, MEMBER_SEARCH_DEBOUNCE_MILLISECONDS);
  }

  function changeFilter(change: Partial<MemberListFilters>): void {
    const nextFilters = { ...draft, ...change };
    setDraft(nextFilters);
    navigate(nextFilters, "push");
  }

  function clearAll(): void {
    clearTimeout(searchTimer.current);
    setDraft(EMPTY_MEMBER_LIST_FILTERS);
    setRequestedFilters(EMPTY_MEMBER_LIST_FILTERS);
  }

  return {
    draft,
    isPending,
    changeSearch,
    changeFilter,
    submit: () => {
      navigate(draft, "push");
    },
    clearAll,
  };
}
