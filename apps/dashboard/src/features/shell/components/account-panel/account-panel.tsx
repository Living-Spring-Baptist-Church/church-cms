import Link from "next/link";

import { cn, Icon } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { ROUTES } from "@core/data/routes.data";
import { LogoutButton } from "@features/auth/components/logout-button/logout-button";
import { StaffAvatar } from "@features/shell/components/staff-avatar/staff-avatar";

type AccountPanelPlacement = "sidebar" | "sheet";

type AccountPanelProps = {
  staffName: string;
  signOut: () => Promise<void>;
  placement: AccountPanelPlacement;
  /** Called when the account link is followed, so the More sheet can close behind it. */
  onNavigate?: () => void;
};

const ACCOUNT_LINK_CLASS_NAME: Record<AccountPanelPlacement, string> = {
  sidebar:
    "text-sidebar-foreground hover:bg-sidebar-foreground/10 focus-visible:ring-sidebar-active",
  sheet: "text-popover-foreground hover:bg-accent focus-visible:ring-ring",
};
const SIGN_OUT_CLASS_NAME: Record<AccountPanelPlacement, string> = {
  sidebar:
    "text-sidebar-foreground hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground focus-visible:ring-sidebar-active focus-visible:ring-offset-sidebar",
  sheet: "",
};

/** Who is signed in, a link to their account security, and sign out. */
export function AccountPanel({ staffName, signOut, placement, onNavigate }: AccountPanelProps) {
  return (
    <nav aria-label={SHELL_COPY.accountNavLabel} className="flex flex-col gap-1">
      <Link
        href={ROUTES.accountSecurity}
        onClick={onNavigate}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-xl p-2 focus-visible:ring-2 focus-visible:outline-none",
          ACCOUNT_LINK_CLASS_NAME[placement],
        )}
      >
        <StaffAvatar staffName={staffName} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{staffName}</span>
          <span className="text-xs">{SHELL_COPY.accountSecurity}</span>
        </span>
        <Icon name="chevron-right" />
      </Link>
      <LogoutButton
        signOut={signOut}
        variant="ghost"
        className={cn("w-full justify-start rounded-xl px-3", SIGN_OUT_CLASS_NAME[placement])}
      />
    </nav>
  );
}
