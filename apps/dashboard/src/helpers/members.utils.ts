import type { ListMembersQuery, ListMembersQueryVariables, MemberStatus } from "@lbc/db/dashboard";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  ARCHIVED_PARAM_VALUE,
  MEMBER_LIST_PARAMS,
  MEMBER_PAGE_SIZE,
  MEMBER_SEARCH_MAX_LENGTH,
  MEMBER_STATUSES,
} from "@core/data/members.data";
import { ROUTES } from "@core/data/routes.data";
import type { MemberListFilters, MemberListQuery, MemberListRow } from "@core/types/members.types";

type MemberListNode = NonNullable<ListMembersQuery["listMembers"]>["edges"][number]["node"];

/** What the parser needs from URLSearchParams, so the server page and the browser share it. */
export type SearchParamsReader = Pick<URLSearchParams, "get" | "getAll">;

export type NextSearchParams = Readonly<Record<string, string | readonly string[] | undefined>>;

type ParseOptions = {
  /** False for roles that may not read archived records: the archived parameter is then ignored. */
  readonly canSeeArchived: boolean;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  return UUID_PATTERN.test(candidate) ? candidate : null;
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

/** Reads the filters and the page cursors. A cursor is passed through as is; the API judges it. */
export function parseMemberListQuery(
  params: SearchParamsReader,
  options: ParseOptions,
): MemberListQuery {
  const cursors = params.getAll(MEMBER_LIST_PARAMS.after).filter((cursor) => cursor !== "");
  return { filters: parseMemberListFilters(params, options), cursors };
}

/** The /members address of a query, with parameters in a fixed order so equal queries give equal links. */
export function buildMemberListHref({ filters, cursors }: MemberListQuery): string {
  const params = new URLSearchParams();
  const namedValues: readonly (readonly [string, string | null])[] = [
    [MEMBER_LIST_PARAMS.search, filters.search === "" ? null : filters.search],
    [MEMBER_LIST_PARAMS.status, filters.status],
    [MEMBER_LIST_PARAMS.department, filters.departmentId],
    [MEMBER_LIST_PARAMS.area, filters.areaId],
    [MEMBER_LIST_PARAMS.archived, filters.includeArchived ? ARCHIVED_PARAM_VALUE : null],
  ];
  namedValues.forEach(([name, paramValue]) => {
    if (paramValue !== null) {
      params.append(name, paramValue);
    }
  });
  cursors.forEach((cursor) => {
    params.append(MEMBER_LIST_PARAMS.after, cursor);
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

export function nextPageQuery(query: MemberListQuery, endCursor: string): MemberListQuery {
  return { ...query, cursors: [...query.cursors, endCursor] };
}

export function previousPageQuery(query: MemberListQuery): MemberListQuery {
  return { ...query, cursors: query.cursors.slice(0, -1) };
}

/** The first page of the same search and filters. */
export function firstPageQuery(query: MemberListQuery): MemberListQuery {
  return { ...query, cursors: [] };
}

/** The S/N of the first row on this page: each earlier page holds a full page of rows. */
export function firstRowNumberOf(query: MemberListQuery): number {
  return query.cursors.length * MEMBER_PAGE_SIZE + 1;
}

export function toListMembersVariables({
  filters,
  cursors,
}: MemberListQuery): ListMembersQueryVariables {
  return {
    search: filters.search === "" ? null : filters.search,
    status: filters.status,
    departmentId: filters.departmentId,
    areaId: filters.areaId,
    includeArchived: filters.includeArchived,
    first: MEMBER_PAGE_SIZE,
    after: cursors.at(-1) ?? null,
  };
}

function readAuxiliaries(node: MemberListNode): readonly string[] {
  return (node.memberDepartmentsCollection?.edges ?? []).flatMap(({ node: link }) =>
    link.department === null ? [] : [link.department.name],
  );
}

/** Maps one API row to the sheet's columns. `rowNumber` is its S/N in the whole list. */
export function toMemberListRow(node: MemberListNode, rowNumber: number): MemberListRow {
  return {
    id: node.id,
    rowNumber,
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

/** The auxiliaries as one comma separated line, or "None". */
export function formatAuxiliaries(auxiliaries: readonly string[]): string {
  return auxiliaries.length === 0
    ? MEMBERS_COPY.noAuxiliary
    : auxiliaries.join(MEMBERS_COPY.auxiliarySeparator);
}

type ShownRowsSummary = {
  readonly firstRow: number;
  readonly rowCount: number;
  readonly hasNextPage: boolean;
};

/** The visible and announced count: "12 people found", "Showing 31 to 60" or "Showing 31 to 45 of 45". */
export function describeShownRows({ firstRow, rowCount, hasNextPage }: ShownRowsSummary): string {
  const lastRow = firstRow + rowCount - 1;
  if (hasNextPage) {
    return MEMBERS_COPY.shownRows.range(firstRow, lastRow);
  }
  return firstRow === 1
    ? MEMBERS_COPY.shownRows.found(rowCount)
    : MEMBERS_COPY.shownRows.rangeOfTotal(firstRow, lastRow, lastRow);
}
