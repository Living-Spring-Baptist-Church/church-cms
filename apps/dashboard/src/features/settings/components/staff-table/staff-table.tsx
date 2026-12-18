import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import { STAFF_TABLE_COLUMNS } from "@core/data/staff.data";
import type { StaffMember } from "@core/types/staff.types";
import { StaffDetailsButton } from "@features/settings/components/staff-details-button/staff-details-button";
import { StaffRoleBadges } from "@features/settings/components/staff-role-badges/staff-role-badges";
import { StaffStatusLabel } from "@features/settings/components/staff-status-label/staff-status-label";
import { useChurchTimeZone } from "@features/shell/components/church-time-zone-provider/church-time-zone-provider";
import { formatDepartmentNames, formatLastSignIn } from "@helpers/staff.utils";

type StaffTableProps = {
  staffMembers: readonly StaffMember[];
  onOpenDetails: (staffId: string) => void;
};

/** The staff accounts on wide screens. The name opens that person's details. */
export function StaffTable({ staffMembers, onOpenDetails }: StaffTableProps) {
  const timeZone = useChurchTimeZone();
  return (
    <Table scrollLabel={STAFF_COPY.tableScrollLabel}>
      <TableCaption className="sr-only">{STAFF_COPY.tableCaption}</TableCaption>
      <TableHeader>
        <TableRow>
          {STAFF_TABLE_COLUMNS.map((column) => (
            <TableHead key={column.id} scope="col">
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {staffMembers.map((staffMember) => (
          <TableRow key={staffMember.id}>
            <TableHead scope="row" className="h-auto py-1">
              <StaffDetailsButton
                fullName={staffMember.fullName}
                onOpen={() => {
                  onOpenDetails(staffMember.id);
                }}
              />
            </TableHead>
            <TableCell className="break-all">
              {staffMember.email ?? STAFF_COPY.emailUnknown}
            </TableCell>
            <TableCell>
              <StaffRoleBadges roles={staffMember.roles} />
            </TableCell>
            <TableCell>{formatDepartmentNames(staffMember.roles)}</TableCell>
            <TableCell>
              <StaffStatusLabel status={staffMember.status} />
            </TableCell>
            <TableCell className="whitespace-nowrap tabular-nums">
              {formatLastSignIn(staffMember.lastSignInAt, timeZone)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
