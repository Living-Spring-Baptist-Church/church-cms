import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_TABLE_COLUMNS } from "@core/data/members.data";
import type { MemberListRow } from "@core/types/members.types";
import { MemberProfileLink } from "@features/members/components/member-profile-link/member-profile-link";
import { MemberFieldValue } from "@features/members/components/member-field-value/member-field-value";
import { MemberStatusLabel } from "@features/members/components/member-status-label/member-status-label";
import { formatAuxiliaries } from "@helpers/members.utils";

type MemberTableProps = {
  rows: readonly MemberListRow[];
};

/**
 * The member list on wide screens, laid out like the area membership registration sheet. The caption
 * names the table for screen readers; the bordered frame around it comes from the results.
 */
export function MemberTable({ rows }: MemberTableProps) {
  return (
    <Table scrollLabel={MEMBERS_COPY.tableScrollLabel}>
      <TableCaption className="sr-only">{MEMBERS_COPY.tableCaption}</TableCaption>
      <TableHeader>
        <TableRow>
          {MEMBER_TABLE_COLUMNS.map((column) => (
            <TableHead key={column.id} scope="col">
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableHead scope="row" className="h-auto py-3">
              <MemberProfileLink memberId={row.id} fullName={row.fullName} />
            </TableHead>
            <TableCell>
              <MemberFieldValue value={row.gender} className="capitalize" />
            </TableCell>
            <TableCell className="whitespace-nowrap tabular-nums">
              <MemberFieldValue value={row.phone} />
            </TableCell>
            <TableCell className="tabular-nums">
              <MemberFieldValue value={row.membershipNumber} />
            </TableCell>
            <TableCell>{formatAuxiliaries(row.auxiliaries)}</TableCell>
            <TableCell>
              <MemberFieldValue value={row.areaName} />
            </TableCell>
            <TableCell>
              <MemberStatusLabel status={row.status} isArchived={row.isArchived} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
