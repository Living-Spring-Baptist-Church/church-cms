import { cn } from "@lbc/ui";

import { SIDEBAR_GHOST_BUTTON_CLASS_NAME } from "@core/data/shell.data";
import { LogoutButton } from "@features/auth/components/logout-button/logout-button";

type ShellSignOutPlacement = "sidebar" | "sheet";

type ShellSignOutButtonProps = {
  signOut: () => Promise<void>;
  placement: ShellSignOutPlacement;
};

const SIGN_OUT_CLASS_NAME: Record<ShellSignOutPlacement, string> = {
  sidebar: SIDEBAR_GHOST_BUTTON_CLASS_NAME,
  sheet: "",
};

/** Sign out at the foot of the sidebar and the More sheet. Account security lives in the header. */
export function ShellSignOutButton({ signOut, placement }: ShellSignOutButtonProps) {
  return (
    <LogoutButton
      signOut={signOut}
      variant="ghost"
      className={cn("w-full justify-start rounded-xl px-3", SIGN_OUT_CLASS_NAME[placement])}
    />
  );
}
