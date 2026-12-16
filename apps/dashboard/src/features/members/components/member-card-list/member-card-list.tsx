import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberListRow } from "@core/types/members.types";
import { MemberProfileLink } from "@features/members/components/member-profile-link/member-profile-link";
import { MemberFieldValue } from "@features/members/components/member-field-value/member-field-value";
import { MemberStatusLabel } from "@features/members/components/member-status-label/member-status-label";
import { formatAuxiliaries } from "@helpers/members.utils";

type MemberCardListProps = {
  rows: readonly MemberListRow[];
};

type MemberDetail = {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
};

function describeMember(row: MemberListRow): readonly MemberDetail[] {
  const { columns } = MEMBERS_COPY;
  return [
    {
      id: "gender",
      label: columns.gender,
      content: <MemberFieldValue value={row.gender} className="capitalize" />,
    },
    { id: "contact", label: columns.contact, content: <MemberFieldValue value={row.phone} /> },
    {
      id: "membershipNumber",
      label: columns.membershipNumber,
      content: <MemberFieldValue value={row.membershipNumber} />,
    },
    { id: "auxiliary", label: columns.auxiliary, content: formatAuxiliaries(row.auxiliaries) },
    { id: "area", label: columns.area, content: <MemberFieldValue value={row.areaName} /> },
    {
      id: "status",
      label: columns.status,
      content: <MemberStatusLabel status={row.status} isArchived={row.isArchived} />,
    },
  ];
}

/**
 * The member list on phones and tablets: one bordered card per person, styled like a table row under
 * its shaded header, in the sheet's order (name, gender, contact, membership number, auxiliary, area,
 * status), with nothing to scroll sideways.
 */
export function MemberCardList({ rows }: MemberCardListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const nameId = `member-${row.id}-name`;
        return (
          <li key={row.id}>
            <Card variant="outlined">
              <article aria-labelledby={nameId}>
                <CardHeader className="border-b border-border bg-secondary px-4 py-3">
                  <CardTitle id={nameId} className="text-base break-words">
                    <MemberProfileLink memberId={row.id} fullName={row.fullName} />
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <dl className="flex flex-col divide-y divide-border text-sm">
                    {describeMember(row).map((detail) => (
                      <div
                        key={detail.id}
                        className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2"
                      >
                        <dt className="text-muted-foreground">{detail.label}</dt>
                        <dd className="min-w-0 text-right break-words">{detail.content}</dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </article>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
