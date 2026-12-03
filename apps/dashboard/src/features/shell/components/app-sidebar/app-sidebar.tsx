import logoMark from "@lbc/ui/assets/brand/lbc-mark.png";
import Image from "next/image";
import Link from "next/link";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { ROUTES } from "@core/data/routes.data";
import type { NavigationModule } from "@core/types/navigation.types";
import { AccountPanel } from "@features/shell/components/account-panel/account-panel";
import { AppNav } from "@features/shell/components/app-nav/app-nav";

type AppSidebarProps = {
  staffName: string;
  /** Already filtered to the modules the signed-in roles may use, in menu order. */
  modules: readonly NavigationModule[];
  signOut: () => Promise<void>;
};

/** The fixed navy sidebar from tablet width up: church mark, modules, then the signed-in account. */
export function AppSidebar({ staffName, modules, signOut }: AppSidebarProps) {
  return (
    <aside
      aria-label={SHELL_COPY.sidebarLabel}
      className="hidden bg-sidebar text-sidebar-foreground md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-sidebar md:flex-col md:border-r md:border-sidebar-border"
    >
      <Link
        href={ROUTES.home}
        aria-label={SHELL_COPY.homeLinkLabel}
        className="m-3 flex items-center gap-3 rounded-xl p-3 focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:outline-none"
      >
        <Image src={logoMark} alt="" priority className="h-11 w-auto shrink-0" />
        <span className="font-display text-sm leading-tight">{SHELL_COPY.churchName}</span>
      </Link>
      <AppNav modules={modules} />
      <div className="border-t border-sidebar-border p-3">
        <AccountPanel staffName={staffName} signOut={signOut} placement="sidebar" />
      </div>
    </aside>
  );
}
