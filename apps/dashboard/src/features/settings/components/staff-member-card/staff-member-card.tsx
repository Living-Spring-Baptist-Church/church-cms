import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { STAFF_COPY } from "@core/copy/staff.copy";
import type {
  DepartmentOption,
  StaffMember,
  StaffRoleActions,
  StaffRoleAssignment,
} from "@core/types/staff.types";
import { AddRoleForm } from "@features/settings/components/add-role-form/add-role-form";
import { DeactivateStaffButton } from "@features/settings/components/deactivate-staff-button/deactivate-staff-button";
import { RemoveRoleButton } from "@features/settings/components/remove-role-button/remove-role-button";
import { rolesAvailableToAdd } from "@helpers/staff.utils";

type StaffMemberCardProps = {
  staffMember: StaffMember;
  departments: readonly DepartmentOption[];
  actions: StaffRoleActions;
};

function describeAssignment({ role, departmentName }: StaffRoleAssignment): string {
  const roleLabel = AUTH_COPY.roleLabels[role];
  return departmentName === null ? roleLabel : `${roleLabel}, ${departmentName}`;
}

/** One staff account: who they are, their status and roles, and what a super admin can change. */
export function StaffMemberCard({ staffMember, departments, actions }: StaffMemberCardProps) {
  const { id, fullName, email, status, roles } = staffMember;
  const isActive = status !== "deactivated";
  const nameId = `staff-${id}-name`;

  return (
    <Card>
      <article aria-labelledby={nameId} className="flex flex-col gap-6">
        <CardHeader>
          <CardTitle id={nameId}>{fullName}</CardTitle>
          <dl className="grid gap-1 text-sm text-muted-foreground">
            <dt className="sr-only">{STAFF_COPY.invite.emailLabel}</dt>
            <dd className="break-all">{email ?? STAFF_COPY.emailUnknown}</dd>
            <dt className="sr-only">{STAFF_COPY.statusLabel}</dt>
            <dd className="font-medium text-foreground">{STAFF_COPY.status[status]}</dd>
          </dl>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-medium">{STAFF_COPY.rolesLabel}</h4>
            {roles.length === 0 ? (
              <p className="text-sm text-muted-foreground">{STAFF_COPY.noRoles}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {roles.map((assignment) => {
                  const assignmentLabel = describeAssignment(assignment);
                  return (
                    <li
                      key={assignment.id}
                      className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <span className="text-sm sm:pt-3">{assignmentLabel}</span>
                      {isActive ? (
                        <RemoveRoleButton
                          change={{
                            staffId: id,
                            role: assignment.role,
                            departmentId: assignment.departmentId,
                          }}
                          accessibleName={STAFF_COPY.removeRole(assignmentLabel, fullName)}
                          revokeRole={actions.revokeRole}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {isActive ? (
            <>
              <AddRoleForm
                staffId={id}
                availableRoles={rolesAvailableToAdd(roles)}
                departments={departments}
                grantRole={actions.grantRole}
              />
              <DeactivateStaffButton
                staffId={id}
                fullName={fullName}
                deactivateStaff={actions.deactivateStaff}
              />
            </>
          ) : null}
        </CardContent>
      </article>
    </Card>
  );
}
