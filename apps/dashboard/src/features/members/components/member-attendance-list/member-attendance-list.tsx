import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberAttendanceEntry } from "@core/types/members.types";
import { formatServiceDateTime } from "@helpers/date.utils";

type MemberAttendanceListProps = {
  attendance: readonly MemberAttendanceEntry[];
};

/** MEM-01 profile: the latest services the person checked in to, newest first. */
export function MemberAttendanceList({ attendance }: MemberAttendanceListProps) {
  const copy = MEMBERS_COPY.profile;
  return (
    <Card>
      <section aria-labelledby="member-attendance-heading" className="flex flex-col gap-6">
        <CardHeader>
          <CardTitle as="h2" id="member-attendance-heading">
            {copy.attendance}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {attendance.length === 0 ? (
            <EmptyState variant="compact" message={copy.noAttendance} />
          ) : (
            <Table>
              <TableCaption className="sr-only">{copy.attendanceCaption}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{copy.attendanceService}</TableHead>
                  <TableHead scope="col">{copy.attendanceCheckedIn}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.serviceName ?? copy.unknownService}</TableCell>
                    <TableCell>{formatServiceDateTime(entry.checkedInAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </section>
    </Card>
  );
}
