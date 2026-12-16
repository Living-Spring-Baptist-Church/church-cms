import type { ListMembersQuery, ListMembersQueryVariables, MemberStatus } from "@lbc/db/dashboard";
import type { SelectOption } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  ARCHIVED_PARAM_VALUE,
  DEFAULT_MEMBER_PAGE_SIZE,
  MEMBER_LIST_PARAMS,
  MEMBER_PAGE_NUMBER_MAX,
  MEMBER_PAGE_SIZES,
  MEMBER_SEARCH_MAX_LENGTH,
  MEMBER_STATUSES,
} from "@core/data/members.data";
import { MEMBER_EDIT_SEGMENT, ROUTES } from "@core/data/routes.data";
import type {
  MemberListFilters,
  MemberListPage,
  MemberListQuery,
  MemberListRow,
} from "@core/types/members.types";
import {
  clampPageSize,
  lastPageNumber,
  pageOffset,
  pageRowRange,
  parsePageNumber,
} from "@helpers/pagination.utils";

type MemberListNode = NonNullable<ListMembersQuery["listMembers"]>["edges"][number]["node"];

/** What the parser needs from URLSearchParams, so the server page and the browser share it. */
export type SearchParamsReader = Pick<URLSearchParams, "get" | "getAll">;

export type NextSearchParams = Readonly<Record<string, string | readonly string[] | undefined>>;

type ParseOptions = {
  /** False for roles that may not read archived records: the archived parameter is then ignored. */
  readonly canSeeArchived: boolean;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a well formed UUID, so a malformed id in a URL is never sent to the API. */
export function isUuid(candidate: string): boolean {
  return UUID_PATTERN.test(candidate);
}

/** The profile page of one member, /members/[id]. */
export function buildMemberProfileHref(memberId: string): string {
  return `${ROUTES.members}/${memberId}`;
}

/** The edit page of one member, /members/[id]/edit. */
export function buildMemberEditHref(memberId: string): string {
  return `${buildMemberProfileHref(memberId)}/${MEMBER_EDIT_SEGMENT}`;
}

/** Turns the searchParams object Next passes a page into URLSearchParams, keeping repeated keys. */
export function toUrlSearchParams(record: NextSearchParams): URLSearchParams {
  const params = new URLSearchParams();
  Object.entries(record).forEach(([name, paramValue]) => {
    const values = typeof paramValue === "string" ? [paramValue] : (paramValue ?? []);
    values.forEach((single) => {
      params.append(name, single);
    });
  });
  return params;
}

function isMemberStatus(candidate: string): candidate is MemberStatus {
  return MEMBER_STATUSES.some((status) => status === candidate);
}

function readUuid(params: SearchParamsReader, name: string): string | null {
  const candidate = params.get(name)?.trim() ?? "";
  return isUuid(candidate) ? candidate : null;
}

function readStatus(params: SearchParamsReader): MemberStatus | null {
  const candidate = params.get(MEMBER_LIST_PARAMS.status) ?? "";
  return isMemberStatus(candidate) ? candidate : null;
}

/** Reads only the filters from the URL. Unknown or malformed values are dropped, never sent to the API. */
export function parseMemberListFilters(
  params: SearchParamsReader,
  { canSeeArchived }: ParseOptions,
): MemberListFilters {
  const search = (params.get(MEMBER_LIST_PARAMS.search) ?? "")
    .trim()
    .slice(0, MEMBER_SEARCH_MAX_LENGTH);
  const includeArchived =
    canSeeArchived && params.get(MEMBER_LIST_PARAMS.archived) === ARCHIVED_PARAM_VALUE;
  return {
    search,
    status: readStatus(params),
    departmentId: readUuid(params, MEMBER_LIST_PARAMS.department),
    areaId: readUuid(params, MEMBER_LIST_PARAMS.area),
    includeArchived,
  };
}

/** Reads the filters, the page number and the page size (moved to the nearest size offered). */
export function parseMemberListQuery(
  params: SearchParamsReader,
  options: ParseOptions,
): MemberListQuery {
  return {
    filters: parseMemberListFilters(params, options),
    page: parsePageNumber(params.get(MEMBER_LIST_PARAMS.page), MEMBER_PAGE_NUMBER_MAX),
    pageSize: clampPageSize(
      params.get(MEMBER_LIST_PARAMS.pageSize),
      MEMBER_PAGE_SIZES,
      DEFAULT_MEMBER_PAGE_SIZE,
    ),
  };
}

/**
 * The /members address of a query, with parameters in a fixed order so equal queries give equal links.
 * Page 1 and the default page size are left out, so the plain list stays at the bare route.
 */
export function buildMemberListHref({ filters, page, pageSize }: MemberListQuery): string {
  const params = new URLSearchParams();
  const namedValues: readonly (readonly [string, string | null])[] = [
    [MEMBER_LIST_PARAMS.search, filters.search === "" ? null : filters.search],
    [MEMBER_LIST_PARAMS.status, filters.status],
    [MEMBER_LIST_PARAMS.department, filters.departmentId],
    [MEMBER_LIST_PARAMS.area, filters.areaId],
    [MEMBER_LIST_PARAMS.archived, filters.includeArchived ? ARCHIVED_PARAM_VALUE : null],
    [MEMBER_LIST_PARAMS.page, page === 1 ? null : String(page)],
    [MEMBER_LIST_PARAMS.pageSize, pageSize === DEFAULT_MEMBER_PAGE_SIZE ? null : String(pageSize)],
  ];
  namedValues.forEach(([name, paramValue]) => {
    if (paramValue !== null) {
      params.append(name, paramValue);
    }
  });
  const queryString = params.toString();
  return queryString === "" ? ROUTES.members : `${ROUTES.members}?${queryString}`;
}

export function hasActiveFilters(filters: MemberListFilters): boolean {
  return (
    filters.search !== "" ||
    filters.status !== null ||
    filters.departmentId !== null ||
    filters.areaId !== null ||
    filters.includeArchived
  );
}

export function areFiltersEqual(first: MemberListFilters, second: MemberListFilters): boolean {
  return (
    first.search === second.search &&
    first.status === second.status &&
    first.departmentId === second.departmentId &&
    first.areaId === second.areaId &&
    first.includeArchived === second.includeArchived
  );
}

/** Another page of the same search, filters and page size. */
export function memberListPageQuery(query: MemberListQuery, page: number): MemberListQuery {
  return { ...query, page };
}

/** The first page of the same search, filters and page size. */
export function firstPageQuery(query: MemberListQuery): MemberListQuery {
  return memberListPageQuery(query, 1);
}

/** The variables of one numbered page: offset only, never an after cursor. */
export function toListMembersVariables({
  filters,
  page,
  pageSize,
}: MemberListQuery): ListMembersQueryVariables {
  return {
    search: filters.search === "" ? null : filters.search,
    status: filters.status,
    departmentId: filters.departmentId,
    areaId: filters.areaId,
    includeArchived: filters.includeArchived,
    first: pageSize,
    offset: pageOffset(page, pageSize),
  };
}

/**
 * The page to send the reader to when the one in the URL is past the end (a shared link after people
 * were archived, a typed page number), or null when the page exists. An empty list goes to page 1.
 */
export function findPageOutOfRange(query: MemberListQuery, totalCount: number): number | null {
  const lastPage = lastPageNumber(totalCount, query.pageSize);
  return query.page > lastPage ? lastPage : null;
}

function readAuxiliaries(node: MemberListNode): readonly string[] {
  return (node.memberDepartmentsCollection?.edges ?? []).flatMap(({ node: link }) =>
    link.department === null ? [] : [link.department.name],
  );
}

/** Maps one API row to the sheet's columns. */
export function toMemberListRow(node: MemberListNode): MemberListRow {
  return {
    id: node.id,
    fullName: `${node.firstName} ${node.lastName}`,
    gender: node.gender,
    phone: node.phone,
    membershipNumber: node.membershipNumber,
    auxiliaries: readAuxiliaries(node),
    areaName: node.area?.name ?? null,
    status: node.status,
    isArchived: node.archivedAt !== null,
  };
}

/**
 * The choices of a filter select, plus the one in the URL when it is not among them (an archived area,
 * an old link), so the select shows what the list is really filtered by instead of "All". An empty
 * selection is no choice, as in a form field left blank.
 */
export function withUnlistedChoice(
  choices: readonly SelectOption[],
  selected: string | null,
  unlistedLabel: string,
): readonly SelectOption[] {
  if (selected === null || selected === "" || choices.some((choice) => choice.value === selected)) {
    return choices;
  }
  return [...choices, { value: selected, label: unlistedLabel }];
}

/** The auxiliaries as one comma separated line, or "None". */
export function formatAuxiliaries(auxiliaries: readonly string[]): string {
  return auxiliaries.length === 0
    ? MEMBERS_COPY.noAuxiliary
    : auxiliaries.join(MEMBERS_COPY.auxiliarySeparator);
}

/** The visible and announced count of a page that has rows: "Showing 11 to 20 of 41 entries". */
export function describeShownRows(
  query: MemberListQuery,
  { rows, totalCount }: MemberListPage,
): string {
  const { firstRow, lastRow } = pageRowRange({
    page: query.page,
    pageSize: query.pageSize,
    rowCount: rows.length,
    totalCount,
  });
  return MEMBERS_COPY.shownRows(firstRow, lastRow, totalCount);
}
