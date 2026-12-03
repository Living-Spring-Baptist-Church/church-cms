import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@lbc/ui";

import { SUPER_ADMIN_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { STAFF_COPY } from "@core/copy/staff.copy";
import { loadStaffManagement } from "@core/services/staff/staff-directory.service";
import {
  deactivateStaffAction,
  grantRoleAction,
  inviteStaffAction,
  revokeRoleAction,
} from "@core/services/staff/staff.actions";
import { InviteStaffForm, StaffDirectory } from "@features/settings/components";

export const metadata: Metadata = { title: STAFF_COPY.pageTitle };

const STAFF_ACTIONS = {
  grantRole: grantRoleAction,
  revokeRole: revokeRoleAction,
  deactivateStaff: deactivateStaffAction,
};

/** SET-02: super admins invite staff, change their roles and deactivate them. */
export default async function StaffSettingsPage() {
  const { client } = await requireRole(SUPER_ADMIN_ROLES);
  const result = await loadStaffManagement(client);
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  const { staffMembers, departments } = result.data;
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-6 md:px-8 md:py-8"
    >
      <section aria-labelledby="staff-heading" className="flex flex-col gap-8">
        <header className="flex flex-col gap-2">
          <h1 id="staff-heading" className="text-2xl font-semibold text-primary">
            {STAFF_COPY.heading}
          </h1>
          <p className="text-muted-foreground">{STAFF_COPY.description}</p>
        </header>
        <Card>
          <CardHeader>
            <CardTitle as="h2">{STAFF_COPY.invite.heading}</CardTitle>
            <CardDescription>{STAFF_COPY.invite.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <InviteStaffForm departments={departments} inviteStaff={inviteStaffAction} />
          </CardContent>
        </Card>
        <section aria-labelledby="staff-directory-heading" className="flex flex-col gap-4">
          <h2 id="staff-directory-heading" className="text-xl font-semibold text-primary">
            {STAFF_COPY.directoryHeading}
          </h2>
          <StaffDirectory
            staffMembers={staffMembers}
            departments={departments}
            actions={STAFF_ACTIONS}
          />
        </section>
      </section>
    </main>
  );
}
