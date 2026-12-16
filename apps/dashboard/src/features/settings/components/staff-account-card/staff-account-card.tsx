import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import { ROUTES } from "@core/data/routes.data";
import type { StaffMember } from "@core/types/staff.types";
import { StaffSummaryList } from "@features/settings/components/staff-summary-list/staff-summary-list";

type StaffAccountCardProps = {
  title: string;
  staffMember: StaffMember;
};

/** A staff account at a glance, linking to staff settings where a super admin changes it. */
export function StaffAccountCard({ title, staffMember }: StaffAccountCardProps) {
  return (
    <Card>
      <section aria-labelledby="staff-account-heading" className="flex flex-col gap-6">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle as="h2" id="staff-account-heading">
            {title}
          </CardTitle>
          <Link
            href={ROUTES.settingsStaff}
            className="flex min-h-11 items-center text-sm text-link underline-offset-4 hover:underline"
          >
            {STAFF_COPY.manageInSettings}
          </Link>
        </CardHeader>
        <CardContent>
          <StaffSummaryList staffMember={staffMember} />
        </CardContent>
      </section>
    </Card>
  );
}
