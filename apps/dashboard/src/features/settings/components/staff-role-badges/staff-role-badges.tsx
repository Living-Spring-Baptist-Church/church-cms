import { Badge } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { STAFF_COPY } from "@core/copy/staff.copy";
import type { StaffRoleAssignment } from "@core/types/staff.types";

type StaffRoleBadgesProps = {
  roles: readonly StaffRoleAssignment[];
};

/** Each role held, as a badge. The department led shows in its own column. */
export function StaffRoleBadges({ roles }: StaffRoleBadgesProps) {
  if (roles.length === 0) {
    return <span className="text-muted-foreground">{STAFF_COPY.noRoles}</span>;
  }
  return (
    <ul className="flex flex-wrap gap-1">
      {roles.map((assignment) => (
        <li key={assignment.id}>
          <Badge variant="secondary">{AUTH_COPY.roleLabels[assignment.role]}</Badge>
        </li>
      ))}
    </ul>
  );
}
