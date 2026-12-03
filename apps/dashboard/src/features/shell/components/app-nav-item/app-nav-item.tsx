"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn, Icon } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import type { NavigationModule } from "@core/types/navigation.types";
import { isRouteActive } from "@helpers/navigation.utils";

/** Where the item sits: the desktop sidebar, the phone tab bar or the phone More sheet. */
export type AppNavItemPlacement = "sidebar" | "tab" | "sheet";

type AppNavItemProps = {
  module: NavigationModule;
  placement: AppNavItemPlacement;
  /** Called when the link is followed, so the More sheet can close behind it. */
  onNavigate?: () => void;
};

// The current item changes on every navigation and by keyboard, so it switches instantly: no transition.
const LAYOUT_CLASS_NAME: Record<AppNavItemPlacement, string> = {
  sidebar: "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
  sheet: "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
  tab: "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium",
};
const LINK_CLASS_NAME: Record<AppNavItemPlacement, string> = {
  sidebar:
    "text-sidebar-foreground hover:bg-sidebar-foreground/10 focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:outline-none",
  sheet:
    "text-popover-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
  tab: "text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
};
const CURRENT_CLASS_NAME: Record<AppNavItemPlacement, string> = {
  sidebar: "bg-sidebar-active/15 font-semibold text-sidebar-active hover:bg-sidebar-active/15",
  sheet: "bg-accent font-semibold text-accent-foreground",
  tab: "font-semibold text-foreground",
};
const UNAVAILABLE_CLASS_NAME: Record<AppNavItemPlacement, string> = {
  sidebar: "text-sidebar-foreground/70",
  sheet: "text-muted-foreground",
  tab: "text-muted-foreground",
};
const TAB_ICON_PILL_CLASS_NAME = "flex items-center justify-center rounded-full px-4 py-1";

type ItemIconProps = {
  module: NavigationModule;
  placement: AppNavItemPlacement;
  isCurrent: boolean;
};

function ItemIcon({ module, placement, isCurrent }: ItemIconProps) {
  if (placement !== "tab") {
    return <Icon name={module.icon} className="size-5" />;
  }
  return (
    <span
      className={cn(
        TAB_ICON_PILL_CLASS_NAME,
        isCurrent && "bg-accent text-accent-foreground",
        !module.isAvailable && "opacity-60",
      )}
    >
      <Icon name={module.icon} className="size-5" />
    </span>
  );
}

/** An unbuilt module: plain text with a note, never a link. The tab bar keeps the note for screen readers. */
function UnavailableItem({ module, placement }: Omit<ItemIconProps, "isCurrent">) {
  const noteClassName = placement === "tab" ? "sr-only" : "text-xs";
  return (
    <span className={cn(LAYOUT_CLASS_NAME[placement], UNAVAILABLE_CLASS_NAME[placement])}>
      <ItemIcon module={module} placement={placement} isCurrent={false} />
      <span className={cn("flex flex-col", placement === "tab" && "items-center")}>
        <span>{module.label}</span>
        <span className={noteClassName}>{SHELL_COPY.notAvailable}</span>
      </span>
    </span>
  );
}

/** One module in the navigation. The current module is marked for screen readers with aria-current. */
export function AppNavItem({ module, placement, onNavigate }: AppNavItemProps) {
  const pathname = usePathname();
  if (!module.isAvailable) {
    return <UnavailableItem module={module} placement={placement} />;
  }
  const isCurrent = isRouteActive(pathname, module.href);
  return (
    <Link
      href={module.href}
      aria-current={isCurrent ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        LAYOUT_CLASS_NAME[placement],
        LINK_CLASS_NAME[placement],
        isCurrent && CURRENT_CLASS_NAME[placement],
      )}
    >
      <ItemIcon module={module} placement={placement} isCurrent={isCurrent} />
      <span>{module.label}</span>
    </Link>
  );
}
