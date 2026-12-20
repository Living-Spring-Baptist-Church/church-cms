import type { ReactNode } from "react";

import { isDemoEnvironment } from "@config/env";
import { filterByRoles } from "@core/auth/roles";
import { requireStaff } from "@core/auth/session";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { NAVIGATION_MODULES } from "@core/data/navigation.data";
import { logoutAction } from "@core/services/auth/auth.actions";
import { loadChurchBrand, loadChurchTimeZone } from "@core/services/settings/settings.service";
import { AppSidebar } from "@features/shell/components/app-sidebar/app-sidebar";
import { AppTabBar } from "@features/shell/components/app-tab-bar/app-tab-bar";
import { AppTopBar } from "@features/shell/components/app-top-bar/app-top-bar";
import { ChurchTimeZoneProvider } from "@features/shell/components/church-time-zone-provider/church-time-zone-provider";
import { DemoBanner } from "@features/shell/components/demo-banner/demo-banner";
import { splitTabBarModules } from "@helpers/navigation.utils";

type DashboardLayoutProps = {
  children: ReactNode;
};

/**
 * Every signed-in staff member gets the shell, so this layout uses requireStaff. Each module
 * page calls requireRole with its own roles, and the navigation below only lists modules the
 * signed-in roles may use: a sidebar from tablet width, a bottom tab bar on phones.
 */
export default async function DashboardLayout({ children }: DashboardLayoutProps) {
  const { profile, client } = await requireStaff();
  const [brand, timeZone] = await Promise.all([
    loadChurchBrand(client),
    loadChurchTimeZone(client),
  ]);
  const modules = filterByRoles(NAVIGATION_MODULES, profile.roles);
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-foreground"
      >
        {SHELL_COPY.skipLink}
      </a>
      <AppSidebar modules={modules} signOut={logoutAction} brand={brand} />
      <div className="flex min-h-dvh flex-col pb-above-tab-bar md:pb-0 md:pl-sidebar">
        <AppTopBar
          staffName={profile.fullName}
          roles={profile.roles}
          now={new Date()}
          timeZone={timeZone}
          brand={brand}
        />
        {isDemoEnvironment() ? <DemoBanner /> : null}
        <ChurchTimeZoneProvider timeZone={timeZone}>{children}</ChurchTimeZoneProvider>
      </div>
      <AppTabBar modules={splitTabBarModules(modules)} signOut={logoutAction} />
    </>
  );
}
