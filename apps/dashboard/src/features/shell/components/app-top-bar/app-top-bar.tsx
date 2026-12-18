import Link from "next/link";

import { Button, cn, Icon } from "@lbc/ui";

import type { StaffRoleName } from "@core/auth/roles";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { ROUTES } from "@core/data/routes.data";
import type { ChurchBrand } from "@core/types/settings.types";
import { PAGE_INSET_CLASS_NAME, SIDEBAR_GHOST_BUTTON_CLASS_NAME } from "@core/data/shell.data";
import { ChurchLogo } from "@features/shell/components/church-logo/church-logo";
import { StaffAvatar } from "@features/shell/components/staff-avatar/staff-avatar";
import { ThemeToggle } from "@features/shell/components/theme-toggle/theme-toggle";
import { formatLongDate, partOfDayAt } from "@helpers/date.utils";
import { firstNameOf } from "@helpers/name.utils";
import { formatRoleLabels } from "@helpers/staff.utils";

type AppTopBarProps = {
  staffName: string;
  /** The signed-in roles, shown under the name in the account link. */
  roles: readonly StaffRoleName[];
  /** The moment the page was rendered, for the greeting and the date. */
  now: Date;
  /** The church time zone from the church profile, for the greeting and the date. */
  timeZone: string;
  /** The church name and logo; phones show the logo here because they have no sidebar. */
  brand: ChurchBrand;
};

const NOTIFICATIONS_NOTE_ID = "notifications-note";
const FOCUS_RING_CLASS_NAME =
  "focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:outline-none";
// Muted text on navy: the same 70% tone as the sidebar's hints, which keeps AA contrast.
const MUTED_TEXT_CLASS_NAME = "text-sidebar-foreground/70";

function buildGreeting(staffName: string, now: Date, timeZone: string): string {
  const greeting = SHELL_COPY.greetings[partOfDayAt(now, timeZone)];
  const firstName = firstNameOf(staffName);
  return firstName === "" ? greeting : `${greeting}, ${firstName}`;
}

/** Notifications are not built yet: a disabled button with a note, never a dead link. */
function NotificationsButton() {
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        disabled
        aria-label={SHELL_COPY.notifications}
        aria-describedby={NOTIFICATIONS_NOTE_ID}
        className={SIDEBAR_GHOST_BUTTON_CLASS_NAME}
      >
        <Icon name="bell" className="size-5" />
      </Button>
      <span id={NOTIFICATIONS_NOTE_ID} className="sr-only">
        {SHELL_COPY.notAvailable}
      </span>
    </>
  );
}

type AccountLinkProps = Pick<AppTopBarProps, "staffName" | "roles">;

/** The avatar, name and roles, linking to account security. Phones show the avatar only. */
function AccountLink({ staffName, roles }: AccountLinkProps) {
  const roleLabels = formatRoleLabels(roles);
  return (
    <Link
      href={ROUTES.accountSecurity}
      className={cn(
        "flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-3 rounded-xl hover:bg-sidebar-foreground/10 md:min-w-0 md:shrink md:py-1 md:pr-2 md:pl-1",
        FOCUS_RING_CLASS_NAME,
      )}
    >
      <StaffAvatar staffName={staffName} />
      <span className="hidden min-w-0 max-w-48 flex-col lg:flex">
        <span className="truncate text-sm font-semibold">{staffName}</span>
        {roleLabels === "" ? null : (
          <span className={cn("truncate text-xs", MUTED_TEXT_CLASS_NAME)}>{roleLabels}</span>
        )}
      </span>
      <Icon name="chevron-down" className={cn("hidden lg:block", MUTED_TEXT_CLASS_NAME)} />
      <span className="sr-only">{SHELL_COPY.accountSecurity}</span>
    </Link>
  );
}

/**
 * The navy bar above every dashboard page: a greeting with today's date, the theme toggle,
 * notifications and the account link. Phones also get the church mark here, because they have
 * no sidebar.
 */
export function AppTopBar({ staffName, roles, now, timeZone, brand }: AppTopBarProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex min-h-header w-full items-center gap-2 border-b border-sidebar-border bg-sidebar py-1 text-sidebar-foreground md:gap-3",
        PAGE_INSET_CLASS_NAME,
      )}
    >
      <Link
        href={ROUTES.home}
        aria-label={SHELL_COPY.homeLinkLabel(brand.churchName)}
        className={cn("shrink-0 rounded-md md:hidden", FOCUS_RING_CLASS_NAME)}
      >
        <ChurchLogo logoUrl={brand.logoUrl} className="h-9 w-auto" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate text-base font-semibold md:text-lg">
          {buildGreeting(staffName, now, timeZone)}
        </p>
        <p className={cn("truncate text-xs md:text-sm", MUTED_TEXT_CLASS_NAME)}>
          {formatLongDate(now, timeZone)}
        </p>
      </div>
      <ThemeToggle className={SIDEBAR_GHOST_BUTTON_CLASS_NAME} />
      <NotificationsButton />
      <AccountLink staffName={staffName} roles={roles} />
    </header>
  );
}
