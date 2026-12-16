import Link from "next/link";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { ROUTES } from "@core/data/routes.data";
import type { NavigationModule } from "@core/types/navigation.types";
import type { ChurchBrand } from "@core/types/settings.types";
import { ChurchLogo } from "@features/shell/components/church-logo/church-logo";
import { ShellSignOutButton } from "@features/shell/components/shell-sign-out-button/shell-sign-out-button";
import { AppNav } from "@features/shell/components/app-nav/app-nav";

type AppSidebarProps = {
  /** Already filtered to the modules the signed-in roles may use, in menu order. */
  modules: readonly NavigationModule[];
  signOut: () => Promise<void>;
  /** The church name and logo from the church profile. */
  brand: ChurchBrand;
};

/** The fixed navy sidebar from tablet width up: church mark, modules, then sign out. */
export function AppSidebar({ modules, signOut, brand }: AppSidebarProps) {
  return (
    <aside
      aria-label={SHELL_COPY.sidebarLabel}
      className="hidden bg-sidebar text-sidebar-foreground md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-sidebar md:flex-col md:border-r md:border-sidebar-border"
    >
      <Link
        href={ROUTES.home}
        aria-label={SHELL_COPY.homeLinkLabel(brand.churchName)}
        className="m-3 flex items-center gap-3 rounded-xl p-3 focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:outline-none"
      >
        <ChurchLogo logoUrl={brand.logoUrl} className="h-11 w-auto shrink-0" />
        <span className="font-display text-sm leading-tight">{brand.churchName}</span>
      </Link>
      <AppNav modules={modules} />
      <div className="border-t border-sidebar-border p-3">
        <ShellSignOutButton signOut={signOut} placement="sidebar" />
      </div>
    </aside>
  );
}
