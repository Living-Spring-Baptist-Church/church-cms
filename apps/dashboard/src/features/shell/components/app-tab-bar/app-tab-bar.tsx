"use client";

import { useState } from "react";

import { cn, Icon, Sheet } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import type { TabBarModules } from "@core/types/navigation.types";
import { AccountPanel } from "@features/shell/components/account-panel/account-panel";
import { AppNavItem } from "@features/shell/components/app-nav-item/app-nav-item";

type AppTabBarProps = {
  staffName: string;
  /** The role's modules, split into the tab bar and the More sheet. */
  modules: TabBarModules;
  signOut: () => Promise<void>;
};

const MORE_BUTTON_CLASS_NAME =
  "flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/**
 * Phone navigation: a bar fixed to the bottom edge with the first modules and a More button. More
 * opens a sheet with the remaining modules and the account, the one animated part of the shell.
 */
export function AppTabBar({ staffName, modules, signOut }: AppTabBarProps) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const closeMore = () => {
    setIsMoreOpen(false);
  };
  return (
    <>
      <nav
        aria-label={SHELL_COPY.mainNavLabel}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-safe-area md:hidden"
      >
        <ul className="flex h-tab-bar items-center px-2">
          {modules.primary.map((module) => (
            <li key={module.id} className="min-w-0 flex-1">
              <AppNavItem module={module} placement="tab" />
            </li>
          ))}
          <li className="min-w-0 flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isMoreOpen}
              onClick={() => {
                setIsMoreOpen(true);
              }}
              className={MORE_BUTTON_CLASS_NAME}
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-full px-4 py-1",
                  isMoreOpen && "bg-accent text-accent-foreground",
                )}
              >
                <Icon name="ellipsis" className="size-5" />
              </span>
              <span>{SHELL_COPY.more.label}</span>
            </button>
          </li>
        </ul>
      </nav>
      <Sheet
        isOpen={isMoreOpen}
        onClose={closeMore}
        title={SHELL_COPY.more.title}
        closeLabel={SHELL_COPY.more.close}
        className="md:hidden"
      >
        {modules.overflow.length > 0 ? (
          <nav aria-label={SHELL_COPY.more.navLabel}>
            <ul className="flex flex-col gap-1">
              {modules.overflow.map((module) => (
                <li key={module.id}>
                  <AppNavItem module={module} placement="sheet" onNavigate={closeMore} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <div className="mt-2 border-t border-border pt-2">
          <AccountPanel
            staffName={staffName}
            signOut={signOut}
            placement="sheet"
            onNavigate={closeMore}
          />
        </div>
      </Sheet>
    </>
  );
}
