import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import type { StaffMember } from "@core/types/staff.types";
import { StaffDetailsButton } from "@features/settings/components/staff-details-button/staff-details-button";
import { StaffSummaryList } from "@features/settings/components/staff-summary-list/staff-summary-list";

type StaffCardListProps = {
  staffMembers: readonly StaffMember[];
  onOpenDetails: (staffId: string) => void;
};

/** The staff accounts on phones and tablets: one bordered card per person, nothing to scroll sideways. */
export function StaffCardList({ staffMembers, onOpenDetails }: StaffCardListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {staffMembers.map((staffMember) => {
        const nameId = `staff-${staffMember.id}-name`;
        return (
          <li key={staffMember.id}>
            <Card variant="outlined">
              <article aria-labelledby={nameId}>
                <CardHeader className="border-b border-border bg-secondary px-4 py-1">
                  <CardTitle id={nameId} className="text-base break-words">
                    <StaffDetailsButton
                      fullName={staffMember.fullName}
                      onOpen={() => {
                        onOpenDetails(staffMember.id);
                      }}
                    />
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <StaffSummaryList staffMember={staffMember} />
                </CardContent>
              </article>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
