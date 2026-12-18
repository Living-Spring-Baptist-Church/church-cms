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

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import type { CursorPage, MemberActivityEntry } from "@core/types/member-profile.types";
import { MemberCursorPager } from "@features/members/components/member-cursor-pager/member-cursor-pager";
import { formatShortDateTime } from "@helpers/date.utils";
import { describeMemberActivity } from "@helpers/member-profile-tabs.utils";

type MemberActivityListProps = {
  activityPage: CursorPage<MemberActivityEntry>;
  newestHref: string | null;
  olderHref: string | null;
  /** The church time zone for the audit timestamps. */
  timeZone: string;
};

/** LBC-63 Activity: who changed the record and which fields, newest first. Never the values. */
export function MemberActivityList({
  activityPage,
  newestHref,
  olderHref,
  timeZone,
}: MemberActivityListProps) {
  const copy = MEMBER_PROFILE_COPY.activity;
  return (
    <Card>
      <section aria-labelledby="member-activity-heading" className="flex flex-col gap-6">
        <CardHeader>
          <CardTitle as="h2" id="member-activity-heading">
            {copy.heading}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {activityPage.entries.length === 0 ? (
            <EmptyState variant="compact" message={copy.empty} />
          ) : (
            <Table scrollLabel={copy.tableScrollLabel}>
              <TableCaption className="sr-only">{copy.caption}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{copy.when}</TableHead>
                  <TableHead scope="col">{copy.who}</TableHead>
                  <TableHead scope="col">{copy.what}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activityPage.entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatShortDateTime(entry.occurredAt, timeZone)}
                    </TableCell>
                    <TableCell>{entry.actorName ?? copy.unknownActor}</TableCell>
                    <TableCell className="min-w-48">{describeMemberActivity(entry)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <MemberCursorPager
            sectionName={copy.heading}
            newestHref={newestHref}
            olderHref={olderHref}
          />
        </CardContent>
      </section>
    </Card>
  );
}
