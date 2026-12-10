import type { StaffDirectoryQuery } from "@lbc/db/dashboard";

import {
  DEPARTMENT_SCOPED_ROLE,
  STAFF_ROLES,
  isStaffRoleName,
  type StaffRoleName,
} from "@core/auth/roles";
import { AUTH_COPY } from "@core/copy/auth.copy";
import type { StaffMember, StaffRoleAssignment, StaffStatus } from "@core/types/staff.types";

type StaffDirectoryNode = StaffDirectoryQuery["staffCollection"]["edges"][number]["node"];

type StatusSource = {
  readonly isActive: boolean;
  readonly lastSignInAt: string | null;
};

/** A staff member who has never signed in has not accepted their invite yet. */
export function determineStaffStatus({ isActive, lastSignInAt }: StatusSource): StaffStatus {
  if (!isActive) {
    return "deactivated";
  }
  return lastSignInAt === null ? "invited" : "active";
}

/** Maps a directory row to the view model, skipping any role this app does not know yet. */
export function toStaffMember(node: StaffDirectoryNode): StaffMember {
  const roles = (node.staffRolesCollection?.edges ?? []).flatMap(({ node: roleNode }) => {
    const { role } = roleNode;
    if (!isStaffRoleName(role)) {
      return [];
    }
    const assignment: StaffRoleAssignment = {
      id: roleNode.id,
      role,
      departmentId: roleNode.departmentId,
      departmentName: roleNode.department?.name ?? null,
    };
    return [assignment];
  });
  return {
    id: node.id,
    fullName: node.fullName,
    email: node.email,
    status: determineStaffStatus(node),
    roles,
  };
}

/** Roles that can still be added: every role not held yet, and department head for another department. */
export function rolesAvailableToAdd(
  assignments: readonly StaffRoleAssignment[],
): readonly StaffRoleName[] {
  const heldRoles = new Set(assignments.map((assignment) => assignment.role));
  return STAFF_ROLES.filter((role) => role === DEPARTMENT_SCOPED_ROLE || !heldRoles.has(role));
}

/** The roles someone holds as one readable line, in the order given: "Secretary, Usher". */
export function formatRoleLabels(roles: readonly StaffRoleName[]): string {
  return roles.map((role) => AUTH_COPY.roleLabels[role]).join(AUTH_COPY.roleLabelSeparator);
}
