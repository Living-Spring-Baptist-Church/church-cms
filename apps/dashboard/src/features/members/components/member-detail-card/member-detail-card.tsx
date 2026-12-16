import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import {
  MemberDetailList,
  type MemberDetail,
} from "@features/members/components/member-detail-list/member-detail-list";
import { MemberFieldValue } from "@features/members/components/member-field-value/member-field-value";
import type { ProfileSection } from "@helpers/member-profile-sections.utils";

type MemberDetailCardProps = {
  section: ProfileSection;
  /** Details that are not plain text, such as the status label, shown before the text rows. */
  leadingDetails?: readonly MemberDetail[];
  /** An action for the whole card, such as an edit button, shown beside the heading. */
  action?: ReactNode;
};

/** One titled group of a member's details, as a card with a description list. */
export function MemberDetailCard({ section, leadingDetails = [], action }: MemberDetailCardProps) {
  const headingId = `member-${section.id}-heading`;
  const details: readonly MemberDetail[] = [
    ...leadingDetails,
    ...section.rows.map((row) => ({
      id: row.id,
      label: row.label,
      content: <MemberFieldValue value={row.text} />,
    })),
  ];
  return (
    <Card>
      <section aria-labelledby={headingId} className="flex flex-col gap-6">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle as="h2" id={headingId}>
            {section.title}
          </CardTitle>
          {action}
        </CardHeader>
        <CardContent>
          <MemberDetailList details={details} />
        </CardContent>
      </section>
    </Card>
  );
}
