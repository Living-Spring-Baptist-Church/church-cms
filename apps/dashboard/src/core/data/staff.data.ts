import type { SelectOption } from "@lbc/ui";

import type { StaffRoleName } from "@core/auth/roles";
import { AUTH_COPY } from "@core/copy/auth.copy";
import type { DepartmentOption } from "@core/types/staff.types";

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
