import type { MemberStatus } from "@lbc/db/dashboard";

import type { DepartmentOption } from "@core/types/staff.types";

/** The rows per page the member list offers (MEMBER_PAGE_SIZES in core/data lists them in order). */
export type MemberPageSize = 10 | 20 | 30;

/** The search and filters of the member list (MEM-04), as they appear in the URL. */
export type MemberListFilters = {
  /** Trimmed search text; empty when there is no search. */
  readonly search: string;
  readonly status: MemberStatus | null;
  readonly departmentId: string | null;
  readonly areaId: string | null;
  readonly includeArchived: boolean;
};

/** One numbered page of the member list: the filters, the page (from 1) and the rows per page. */
export type MemberListQuery = {
  readonly filters: MemberListFilters;
  readonly page: number;
  readonly pageSize: MemberPageSize;
};

/** A row of the member list, in the column order of the area membership registration sheet (MEM-06). */
export type MemberListRow = {
  readonly id: string;
  readonly fullName: string;
  readonly gender: string | null;
  readonly phone: string | null;
  readonly membershipNumber: string | null;
  /** Department (auxiliary) names, for example MENS or WMU. */
  readonly auxiliaries: readonly string[];
  readonly areaName: string | null;
  readonly status: MemberStatus;
  readonly isArchived: boolean;
};

export type MemberListPage = {
  readonly rows: readonly MemberListRow[];
  /** Everyone the signed-in roles may see for the same search and filters, across all pages. */
  readonly totalCount: number;
};

/** An area a member can belong to, for the area filter. */
export type AreaOption = {
  readonly id: string;
  readonly name: string;
};

/** The areas the API returned, and whether more exist than one page holds. */
export type AreaOptions = {
  readonly areas: readonly AreaOption[];
  readonly hasMoreAreas: boolean;
};

/** The choices of the auxiliary and area filters, read from the API. */
export type MemberFilterOptions = AreaOptions & {
  readonly departments: readonly DepartmentOption[];
};
