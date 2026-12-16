import type { MemberStatus } from "@lbc/db/dashboard";
import type { UseFormReturn } from "react-hook-form";

import type { ActionResult } from "@core/errors/app-error";
import type {
  ArchiveMemberInput,
  MemberDuplicateCheckInput,
  MemberFormInput,
  MemberFormValues,
  RestoreMemberInput,
  SaveMemberInput,
} from "@core/schemas/members.schema";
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

/** A household a member can belong to. The address lives on the household (MEM-03). */
export type HouseholdOption = {
  readonly id: string;
  readonly name: string;
  readonly address: string | null;
};

/** The choices of the member form, read from the API. */
export type MemberFormOptions = {
  readonly departments: readonly DepartmentOption[];
  readonly areas: readonly AreaOption[];
  readonly households: readonly HouseholdOption[];
};

/** One check-in on the profile: the service and when the person checked in. */
export type MemberAttendanceEntry = {
  readonly id: string;
  readonly checkedInAt: string;
  readonly serviceName: string | null;
};

/** One member as the profile and the edit form show them (MEM-01). Dates are YYYY-MM-DD. */
export type MemberProfile = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly fullName: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly dateOfBirth: string | null;
  readonly adultConfirmed: boolean;
  readonly gender: string | null;
  readonly maritalStatus: string | null;
  readonly status: MemberStatus;
  readonly firstVisitOn: string | null;
  /** How a visitor heard about the church (MEM-02), or null. */
  readonly howHeard: string | null;
  readonly joinedOn: string | null;
  readonly smsOptOut: boolean;
  readonly consentRecordedAt: string | null;
  readonly membershipNumber: string | null;
  readonly isArchived: boolean;
  readonly archiveReason: string | null;
  readonly household: HouseholdOption | null;
  readonly area: AreaOption | null;
  readonly departments: readonly DepartmentOption[];
  readonly recentAttendance: readonly MemberAttendanceEntry[];
  /** True when one of their departments is a children's ministry (its head may read medical notes). */
  readonly isInChildrensMinistry: boolean;
};

/** A record that may be the same person as the one being saved. */
export type MemberDuplicate = {
  readonly id: string;
  readonly fullName: string;
  readonly phone: string | null;
  readonly dateOfBirth: string | null;
  readonly isArchived: boolean;
};

/** A saved member. The departments are saved second, so they can fail on their own. */
export type MemberSaveOutcome = {
  readonly memberId: string;
  /** A plain message when the details saved but the departments did not, otherwise null. */
  readonly departmentsError: string | null;
};

/** The server actions the member form calls, passed in so the form stays testable. */
export type MemberFormActions = {
  readonly saveMember: (input: SaveMemberInput) => Promise<ActionResult<MemberSaveOutcome>>;
  readonly findDuplicates: (
    input: MemberDuplicateCheckInput,
  ) => Promise<ActionResult<readonly MemberDuplicate[]>>;
};

export type ArchiveMemberAction = (input: ArchiveMemberInput) => Promise<ActionResult>;
export type RestoreMemberAction = (input: RestoreMemberInput) => Promise<ActionResult>;

/** The member form as its field groups receive it. */
export type MemberFormApi = UseFormReturn<MemberFormInput, unknown, MemberFormValues>;
