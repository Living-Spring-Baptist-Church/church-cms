import Link from "next/link";

import {
  Button,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { FOLLOW_UP_TABLE_COLUMNS } from "@core/data/visitors.data";
import type { FollowUpRow } from "@core/types/visitors.types";
import { FollowUpStatusLabel } from "@features/visitors/components/follow-up-status-label/follow-up-status-label";
import { buildMemberProfileHref } from "@helpers/members.utils";
import { describeFollowUp } from "@helpers/visitors.utils";

type FollowUpTableProps = {
  rows: readonly FollowUpRow[];
  /** False on the visitor's own profile, where the name and phone would repeat. */
  showsVisitor: boolean;
  onEdit: (followUpId: string) => void;
};

type FollowUpTableRowProps = {
  row: FollowUpRow;
  showsVisitor: boolean;
  onEdit: (followUpId: string) => void;
};

function FollowUpTableRow({ row, showsVisitor, onEdit }: FollowUpTableRowProps) {
  const copy = VISITORS_COPY.followUps;
  const described = describeFollowUp(row);
  const dueOn = <span className="whitespace-nowrap tabular-nums">{described.dueOn}</span>;
  return (
    <TableRow>
      {showsVisitor ? (
        <>
          <TableHead scope="row">
            <Link
              href={buildMemberProfileHref(row.visitor.id)}
              className="text-link underline-offset-4 hover:underline"
            >
              {row.visitor.fullName}
            </Link>
          </TableHead>
          <TableCell className="whitespace-nowrap">{row.visitor.phone ?? copy.noPhone}</TableCell>
          <TableCell>{dueOn}</TableCell>
        </>
      ) : (
        <TableHead scope="row">{dueOn}</TableHead>
      )}
      <TableCell>
        <FollowUpStatusLabel status={row.status} isOverdue={row.isOverdue} />
      </TableCell>
      <TableCell>{described.assignee}</TableCell>
      <TableCell className="break-words">{described.notes}</TableCell>
      <TableCell>
        <Button
          variant="outline"
          aria-haspopup="dialog"
          aria-label={copy.editFor(row.visitor.fullName)}
          onClick={() => {
            onEdit(row.id);
          }}
        >
          {copy.edit}
        </Button>
      </TableCell>
    </TableRow>
  );
}

/** MEM-02: follow-ups on wide screens, earliest due first. Edit opens the follow-up in a dialog. */
export function FollowUpTable({ rows, showsVisitor, onEdit }: FollowUpTableProps) {
  const columns = FOLLOW_UP_TABLE_COLUMNS.filter(
    (column) => showsVisitor || !column.isAboutVisitor,
  );
  return (
    <Table scrollLabel={VISITORS_COPY.followUps.tableScrollLabel}>
      <TableCaption className="sr-only">{VISITORS_COPY.followUps.tableCaption}</TableCaption>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column.id} scope="col">
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <FollowUpTableRow key={row.id} row={row} showsVisitor={showsVisitor} onEdit={onEdit} />
        ))}
      </TableBody>
    </Table>
  );
}
