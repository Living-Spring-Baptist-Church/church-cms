import Link from "next/link";

import { Button, Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { FollowUpRow } from "@core/types/visitors.types";
import { FollowUpStatusLabel } from "@features/visitors/components/follow-up-status-label/follow-up-status-label";
import { buildMemberProfileHref } from "@helpers/members.utils";
import { describeFollowUp } from "@helpers/visitors.utils";

type FollowUpCardListProps = {
  rows: readonly FollowUpRow[];
  /** False on the visitor's own profile: the card is titled by its due date instead of the name. */
  showsVisitor: boolean;
  onEdit: (followUpId: string) => void;
};

type FollowUpCardProps = {
  row: FollowUpRow;
  showsVisitor: boolean;
  onEdit: (followUpId: string) => void;
};

function FollowUpCard({ row, showsVisitor, onEdit }: FollowUpCardProps) {
  const copy = VISITORS_COPY.followUps;
  const described = describeFollowUp(row);
  const titleId = `follow-up-${row.id}-title`;
  const details = [
    ...(showsVisitor
      ? [
          { id: "phone", label: copy.columns.phone, text: row.visitor.phone ?? copy.noPhone },
          { id: "dueOn", label: copy.columns.dueOn, text: described.dueOn },
        ]
      : []),
    { id: "assignee", label: copy.columns.assignee, text: described.assignee },
    { id: "notes", label: copy.columns.notes, text: described.notes },
  ];
  return (
    <Card variant="outlined">
      <article aria-labelledby={titleId}>
        <CardHeader className="border-b border-border bg-secondary px-4 py-3">
          <CardTitle id={titleId} className="text-base break-words">
            {showsVisitor ? (
              <Link
                href={buildMemberProfileHref(row.visitor.id)}
                className="text-link underline-offset-4 hover:underline"
              >
                {row.visitor.fullName}
              </Link>
            ) : (
              described.dueOn
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          <FollowUpStatusLabel status={row.status} isOverdue={row.isOverdue} />
          <dl className="grid grid-cols-1 gap-2 text-sm">
            {details.map((detail) => (
              <div key={detail.id} className="flex flex-col">
                <dt className="text-muted-foreground">{detail.label}</dt>
                <dd className="break-words">{detail.text}</dd>
              </div>
            ))}
          </dl>
          <Button
            variant="outline"
            aria-haspopup="dialog"
            aria-label={copy.editFor(row.visitor.fullName)}
            className="self-start"
            onClick={() => {
              onEdit(row.id);
            }}
          >
            {copy.edit}
          </Button>
        </CardContent>
      </article>
    </Card>
  );
}

/** MEM-02: follow-ups on phones and tablets, one card each, nothing to scroll sideways. */
export function FollowUpCardList({ rows, showsVisitor, onEdit }: FollowUpCardListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.id}>
          <FollowUpCard row={row} showsVisitor={showsVisitor} onEdit={onEdit} />
        </li>
      ))}
    </ul>
  );
}
