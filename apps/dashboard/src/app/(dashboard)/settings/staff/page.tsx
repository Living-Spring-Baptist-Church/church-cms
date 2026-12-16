import type { Metadata } from "next";

import { ErrorState } from "@lbc/ui";

import { SUPER_ADMIN_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { STAFF_COPY } from "@core/copy/staff.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { loadStaffManagement } from "@core/services/staff/staff-directory.service";
import {
  deactivateStaffAction,
  grantRoleAction,
  inviteStaffAction,
  revokeRoleAction,
} from "@core/services/staff/staff.actions";
import { InviteStaffDialog, SettingsNav, StaffDirectory } from "@features/settings/components";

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
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <SettingsNav currentSectionId="staff" />
      <section aria-labelledby="staff-heading" className="flex flex-col gap-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2">
            <h1 id="staff-heading" className="text-2xl font-semibold text-primary">
              {STAFF_COPY.heading}
            </h1>
            <p className="text-muted-foreground">{STAFF_COPY.description}</p>
          </div>
          {result.ok ? (
            <InviteStaffDialog
              departments={result.data.departments}
              inviteStaff={inviteStaffAction}
            />
          ) : null}
        </header>
        <section aria-labelledby="staff-directory-heading" className="flex flex-col gap-4">
          <h2 id="staff-directory-heading" className="text-xl font-semibold text-primary">
            {STAFF_COPY.directoryHeading}
          </h2>
          {result.ok ? (
            <StaffDirectory
              staffMembers={result.data.staffMembers}
              departments={result.data.departments}
              actions={STAFF_ACTIONS}
            />
          ) : (
            <ErrorState
              title={STAFF_COPY.error.title}
              titleAs="h2"
              message={result.error.message}
              retryLabel={STAFF_COPY.error.retry}
              retryHref={ROUTES.settingsStaff}
            />
          )}
        </section>
      </section>
    </main>
  );
}
