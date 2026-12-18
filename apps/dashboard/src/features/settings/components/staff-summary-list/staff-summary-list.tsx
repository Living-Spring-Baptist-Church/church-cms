import type { ReactNode } from "react";

import { STAFF_COPY } from "@core/copy/staff.copy";
import type { StaffMember } from "@core/types/staff.types";
import { StaffRoleBadges } from "@features/settings/components/staff-role-badges/staff-role-badges";
import { StaffStatusLabel } from "@features/settings/components/staff-status-label/staff-status-label";
import { useChurchTimeZone } from "@features/shell/components/church-time-zone-provider/church-time-zone-provider";
import { formatDepartmentNames, formatLastSignIn } from "@helpers/staff.utils";

type StaffSummaryListProps = {
  staffMember: StaffMember;
};

type StaffSummaryRow = {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
};

function describeStaffMember(
  staffMember: StaffMember,
  timeZone: string,
): readonly StaffSummaryRow[] {
  const { columns } = STAFF_COPY;
  return [
    {
      id: "email",
      label: columns.email,
      content: <span className="break-all">{staffMember.email ?? STAFF_COPY.emailUnknown}</span>,
    },
    { id: "roles", label: columns.roles, content: <StaffRoleBadges roles={staffMember.roles} /> },
    {
      id: "department",
      label: columns.department,
      content: formatDepartmentNames(staffMember.roles),
    },
    {
      id: "status",
      label: columns.status,
      content: <StaffStatusLabel status={staffMember.status} />,
    },
    {
      id: "lastSignIn",
      label: columns.lastSignIn,
      content: formatLastSignIn(staffMember.lastSignInAt, timeZone),
    },
  ];
}

/** One staff account's details as label and value pairs, in the staff table's column order. */
export function StaffSummaryList({ staffMember }: StaffSummaryListProps) {
  const timeZone = useChurchTimeZone();
  return (
    <dl className="flex flex-col divide-y divide-border text-sm">
      {describeStaffMember(staffMember, timeZone).map((row) => (
        <div
          key={row.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
        >
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="flex min-w-0 justify-end text-right break-words">{row.content}</dd>
        </div>
      ))}
    </dl>
  );
}
