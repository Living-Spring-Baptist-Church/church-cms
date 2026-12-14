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
import { MemberFieldValue } from "@features/members/components/member-field-value/member-field-value";
import { MemberStatusLabel } from "@features/members/components/member-status-label/member-status-label";
import { formatAuxiliaries } from "@helpers/members.utils";

type MemberTableProps = {
  rows: readonly MemberListRow[];
};

/** The member list on wide screens, laid out like the area membership registration sheet. */
export function MemberTable({ rows }: MemberTableProps) {
  return (
    <Table scrollLabel={MEMBERS_COPY.tableScrollLabel} className="caption-top">
      <TableCaption className="mt-0 mb-3 text-left">{MEMBERS_COPY.tableCaption}</TableCaption>
      <TableHeader>
        <TableRow>
          {MEMBER_TABLE_COLUMNS.map((column) => (
            <TableHead key={column.id} scope="col">
              {column.spokenLabel === undefined ? (
                column.label
              ) : (
                <>
                  <span aria-hidden="true">{column.label}</span>
                  <span className="sr-only">{column.spokenLabel}</span>
                </>
              )}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="text-muted-foreground tabular-nums">{row.rowNumber}</TableCell>
            <TableHead scope="row" className="h-auto py-3">
              {row.fullName}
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
