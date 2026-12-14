import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberListRow } from "@core/types/members.types";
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
 * The member list on phones and tablets: one card per person in the sheet's order (S/N, name, gender,
 * contact, membership number, auxiliary, area, status), with nothing to scroll sideways.
 */
export function MemberCardList({ rows }: MemberCardListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const nameId = `member-${row.id}-name`;
        return (
          <li key={row.id}>
            <Card className="gap-3 py-4">
              <article aria-labelledby={nameId} className="flex flex-col gap-3">
                <CardHeader className="px-4">
                  <p className="text-xs text-muted-foreground tabular-nums">
                    <span aria-hidden="true">
                      {MEMBERS_COPY.columns.rowNumberOf(row.rowNumber)}
                    </span>
                    <span className="sr-only">
                      {MEMBERS_COPY.columns.rowNumberSpokenOf(row.rowNumber)}
                    </span>
                  </p>
                  <CardTitle id={nameId} className="text-base break-words">
                    {row.fullName}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <dl className="flex flex-col gap-2 text-sm">
                    {describeMember(row).map((detail) => (
                      <div
                        key={detail.id}
                        className="flex flex-wrap justify-between gap-x-4 gap-y-1"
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
