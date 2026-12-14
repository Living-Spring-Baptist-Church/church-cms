import { EmptyState } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import type { DepartmentOption, StaffMember, StaffRoleActions } from "@core/types/staff.types";
import { StaffMemberCard } from "@features/settings/components/staff-member-card/staff-member-card";

type StaffDirectoryProps = {
  staffMembers: readonly StaffMember[];
  departments: readonly DepartmentOption[];
  actions: StaffRoleActions;
};

/** Every staff account with roles and status (SET-02, super admin only). */
export function StaffDirectory({ staffMembers, departments, actions }: StaffDirectoryProps) {
  if (staffMembers.length === 0) {
    return <EmptyState illustration="empty" message={STAFF_COPY.empty} />;
  }
  return (
    <ul className="grid gap-6 lg:grid-cols-2">
      {staffMembers.map((staffMember) => (
        <li key={staffMember.id}>
          <StaffMemberCard staffMember={staffMember} departments={departments} actions={actions} />
        </li>
      ))}
    </ul>
  );
}
