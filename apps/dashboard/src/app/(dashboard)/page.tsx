import type { Metadata } from "next";

import { Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { STAFF_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { AUTH_COPY } from "@core/copy/auth.copy";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { loadOverview } from "@core/services/overview/overview.service";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import { OverviewCards, QuickActions } from "@features/overview/components";
import { visibleQuickActions } from "@helpers/overview.utils";

export const metadata: Metadata = { title: AUTH_COPY.home.pageTitle };

/** The overview is for every recognised staff role. Each card and action then filters by role. */
export default async function HomePage() {
  const { profile, client } = await requireRole(STAFF_ROLES);
  const [overview, timeZone] = await Promise.all([
    loadOverview({ client, roles: profile.roles, asOf: new Date() }),
    loadChurchTimeZone(client),
  ]);
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="home-heading" className="flex flex-col gap-8">
        <h1 id="home-heading" className="text-2xl font-semibold text-primary">
          {AUTH_COPY.home.heading}
        </h1>
        <QuickActions actions={visibleQuickActions(profile.roles)} />
        <OverviewCards overview={overview} timeZone={timeZone} />
        <Card>
          <CardHeader>
            <CardTitle as="h2">{AUTH_COPY.home.rolesLabel}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-2">
              {profile.roles.map((roleName) => (
                <li
                  key={roleName}
                  className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground"
                >
                  {AUTH_COPY.roleLabels[roleName]}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
