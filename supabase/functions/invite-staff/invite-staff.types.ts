import type { InviteStaffErrorCode } from "./invite-staff.errors.ts";

/** A validated invite request. Roles are app_role values; the database checks them. */
export type StaffInvite = {
  readonly email: string;
  readonly fullName: string;
  readonly roles: readonly string[];
  readonly departmentId: string | null;
};

export type InvitedStaff = {
  readonly id: string;
  readonly fullName: string;
  readonly isActive: boolean;
};

export type InviteOutcome<TData> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly code: InviteStaffErrorCode };
