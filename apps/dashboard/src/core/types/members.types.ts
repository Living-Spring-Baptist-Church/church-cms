import type { MemberStatus } from "@lbc/db/dashboard";

import type { DepartmentOption } from "@core/types/staff.types";

/** The search and filters of the member list (MEM-04), as they appear in the URL. */
export type MemberListFilters = {
  /** Trimmed search text; empty when there is no search. */
  readonly search: string;
  readonly status: MemberStatus | null;
  readonly departmentId: string | null;
  readonly areaId: string | null;
  readonly includeArchived: boolean;
};

/** One page of the member list: the filters, plus the cursor that ends each earlier page, oldest first. */
export type MemberListQuery = {
  readonly filters: MemberListFilters;
  /** Empty on the first page. The last one is the `after` cursor of this page. */
  readonly cursors: readonly string[];
};

/** A row of the member list, in the column order of the area membership registration sheet (MEM-06). */
export type MemberListRow = {
  readonly id: string;
  /** S/N: the position of the row in the whole list, counting earlier pages. */
  readonly rowNumber: number;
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
  readonly hasNextPage: boolean;
  /** The cursor after the last row, used to open the next page. */
  readonly endCursor: string | null;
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
