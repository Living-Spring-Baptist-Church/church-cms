import type { StaffRoleName } from "@core/auth/roles";
import type { ActionResult } from "@core/errors/app-error";
import type { DeactivateStaffInput, StaffRoleChangeInput } from "@core/schemas/staff.schema";

/** The signed-in staff member as the dashboard needs to know them. */
export type StaffProfile = {
  readonly id: string;
  readonly fullName: string;
  readonly isActive: boolean;
  readonly roles: readonly StaffRoleName[];
  readonly hasUnrecognisedRole: boolean;
};

/** Whether a staff account can sign in, is still waiting on its invite, or was deactivated. */
export type StaffStatus = "active" | "invited" | "deactivated";

/** One role a staff member holds; department head roles name their department. */
export type StaffRoleAssignment = {
  readonly id: string;
  readonly role: StaffRoleName;
  readonly departmentId: string | null;
  readonly departmentName: string | null;
};

/** A row of the staff directory on /settings/staff (super admin only). */
export type StaffMember = {
  readonly id: string;
  readonly fullName: string;
  readonly email: string | null;
  readonly status: StaffStatus;
  /** ISO timestamp of the last sign-in, null before the invite is accepted. */
  readonly lastSignInAt: string | null;
  readonly roles: readonly StaffRoleAssignment[];
};

export type DepartmentOption = {
  readonly id: string;
  readonly name: string;
};

export type StaffManagementData = {
  readonly staffMembers: readonly StaffMember[];
  readonly departments: readonly DepartmentOption[];
};

/** The server actions the staff screen calls, passed in so components stay testable. */
export type StaffRoleActions = {
  readonly grantRole: (input: StaffRoleChangeInput) => Promise<ActionResult>;
  readonly revokeRole: (input: StaffRoleChangeInput) => Promise<ActionResult>;
  readonly deactivateStaff: (input: DeactivateStaffInput) => Promise<ActionResult>;
};
