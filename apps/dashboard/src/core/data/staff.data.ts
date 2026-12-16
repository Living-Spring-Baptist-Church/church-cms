import type { BadgeVariant, SelectOption } from "@lbc/ui";

import type { StaffRoleName } from "@core/auth/roles";
import { AUTH_COPY } from "@core/copy/auth.copy";
import { STAFF_COPY } from "@core/copy/staff.copy";
import type { DepartmentOption, StaffStatus } from "@core/types/staff.types";

/** Church staff is a few dozen people, so one page holds everyone. */
export const STAFF_DIRECTORY_PAGE_SIZE = 200;
export const DEPARTMENT_OPTIONS_PAGE_SIZE = 200;

export const INVITE_STAFF_FUNCTION = "invite-staff";

export function toRoleOptions(roles: readonly StaffRoleName[]): readonly SelectOption[] {
  return roles.map((role) => ({ value: role, label: AUTH_COPY.roleLabels[role] }));
}

export function toDepartmentOptions(
  departments: readonly DepartmentOption[],
): readonly SelectOption[] {
  return departments.map((department) => ({ value: department.id, label: department.name }));
}

type StaffTableColumn = {
  readonly id: keyof typeof STAFF_COPY.columns;
  readonly label: string;
};

export const STAFF_TABLE_COLUMNS: readonly StaffTableColumn[] = [
  { id: "name", label: STAFF_COPY.columns.name },
  { id: "email", label: STAFF_COPY.columns.email },
  { id: "roles", label: STAFF_COPY.columns.roles },
  { id: "department", label: STAFF_COPY.columns.department },
  { id: "status", label: STAFF_COPY.columns.status },
  { id: "lastSignIn", label: STAFF_COPY.columns.lastSignIn },
];

/** Active stays plain text; a pending invite or a deactivated account gets a badge. */
export const STAFF_STATUS_BADGES: Readonly<Record<StaffStatus, BadgeVariant | null>> = {
  active: null,
  invited: "info",
  deactivated: "outline",
};
