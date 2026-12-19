import Link from "next/link";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import type { ContentSummary } from "@core/types/content.types";
import { ContentStatusBadge } from "@features/content/components/content-status-badge/content-status-badge";
import {
  contentItemHref,
  describeStaffReference,
  getContentDisplayState,
} from "@helpers/content.utils";
import { formatShortDateTime } from "@helpers/date.utils";

type ContentTableProps = {
  rows: readonly ContentSummary[];
  viewerId: string;
  timeZone: string;
  nowIso: string;
};

const { columns, tableCaption, notScheduled } = CONTENT_COPY.list;

export function ContentTable({ rows, viewerId, timeZone, nowIso }: ContentTableProps) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <Table>
        <TableCaption className="sr-only">{tableCaption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{columns.title}</TableHead>
            <TableHead scope="col">{columns.kind}</TableHead>
            <TableHead scope="col">{columns.status}</TableHead>
            <TableHead scope="col">{columns.author}</TableHead>
            <TableHead scope="col">{columns.publishAt}</TableHead>
            <TableHead scope="col">{columns.updatedAt}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="font-medium">
                <Link href={contentItemHref(row.id)} className="text-link underline">
                  {row.title}
                </Link>
              </TableCell>
              <TableCell>{CONTENT_COPY.kinds[row.kind]}</TableCell>
              <TableCell>
                <ContentStatusBadge state={getContentDisplayState(row, nowIso)} />
              </TableCell>
              <TableCell>
                {describeStaffReference({
                  staffId: row.authorId,
                  staffName: row.authorName,
                  viewerId,
                })}
              </TableCell>
              <TableCell>
                {row.publishAt === null
                  ? notScheduled
                  : formatShortDateTime(row.publishAt, timeZone)}
              </TableCell>
              <TableCell>{formatShortDateTime(row.updatedAt, timeZone)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
