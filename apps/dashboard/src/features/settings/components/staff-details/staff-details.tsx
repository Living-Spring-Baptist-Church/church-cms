import { STAFF_COPY } from "@core/copy/staff.copy";
import type { DepartmentOption, StaffMember, StaffRoleActions } from "@core/types/staff.types";
import { AddRoleForm } from "@features/settings/components/add-role-form/add-role-form";
import { DeactivateStaffButton } from "@features/settings/components/deactivate-staff-button/deactivate-staff-button";
import { RemoveRoleButton } from "@features/settings/components/remove-role-button/remove-role-button";
import { StaffSummaryList } from "@features/settings/components/staff-summary-list/staff-summary-list";
import { describeRoleAssignment, rolesAvailableToAdd } from "@helpers/staff.utils";

type StaffDetailsProps = {
  staffMember: StaffMember;
  departments: readonly DepartmentOption[];
  actions: StaffRoleActions;
};

/** One staff account in full: its details, its roles and what a super admin can change. */
export function StaffDetails({ staffMember, departments, actions }: StaffDetailsProps) {
  const { id, fullName, status, roles } = staffMember;
  const isActive = status !== "deactivated";
  const rolesHeadingId = `staff-${id}-roles`;

  return (
    <div className="flex flex-col gap-6">
      <StaffSummaryList staffMember={staffMember} />
      <section aria-labelledby={rolesHeadingId} className="flex flex-col gap-3">
        <h3 id={rolesHeadingId} className="text-sm font-medium">
          {STAFF_COPY.rolesLabel}
        </h3>
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">{STAFF_COPY.noRoles}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {roles.map((assignment) => {
              const assignmentLabel = describeRoleAssignment(assignment);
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
                      successMessage={STAFF_COPY.roleRemoved(assignmentLabel, fullName)}
                      revokeRole={actions.revokeRole}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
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
    </div>
  );
}
