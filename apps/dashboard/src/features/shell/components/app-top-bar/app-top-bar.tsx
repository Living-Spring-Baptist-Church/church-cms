import logoMark from "@lbc/ui/assets/brand/lbc-mark.png";
import Image from "next/image";
import Link from "next/link";

import { Button, Icon } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { ROUTES } from "@core/data/routes.data";
import { StaffAvatar } from "@features/shell/components/staff-avatar/staff-avatar";
import { formatLongDate, partOfDayAt } from "@helpers/date.utils";
import { firstNameOf } from "@helpers/name.utils";

type AppTopBarProps = {
  staffName: string;
  /** The moment the page was rendered, for the greeting and the date. */
  now: Date;
};

const NOTIFICATIONS_NOTE_ID = "notifications-note";
const FOCUS_RING_CLASS_NAME =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function buildGreeting(staffName: string, now: Date): string {
  const greeting = SHELL_COPY.greetings[partOfDayAt(now)];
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
      >
        <Icon name="bell" className="size-5" />
      </Button>
      <span id={NOTIFICATIONS_NOTE_ID} className="sr-only">
        {SHELL_COPY.notAvailable}
      </span>
    </>
  );
}

/**
 * The bar above every dashboard page: a greeting with today's date, notifications and the account
 * avatar. Phones also get the church mark here, because they have no sidebar.
 */
export function AppTopBar({ staffName, now }: AppTopBarProps) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 pt-4 md:gap-3 md:px-8 md:pt-8">
      <Link
        href={ROUTES.home}
        aria-label={SHELL_COPY.homeLinkLabel}
        className={`shrink-0 rounded-md md:hidden ${FOCUS_RING_CLASS_NAME}`}
      >
        <Image src={logoMark} alt="" priority className="h-9 w-auto" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate text-base font-semibold text-foreground md:text-2xl">
          {buildGreeting(staffName, now)}
        </p>
        <p className="truncate text-xs text-muted-foreground md:text-sm">{formatLongDate(now)}</p>
      </div>
      <NotificationsButton />
      {/* Named by hidden text, not aria-label, so the visible initials never contradict the name. */}
      <Link
        href={ROUTES.accountSecurity}
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${FOCUS_RING_CLASS_NAME}`}
      >
        <StaffAvatar staffName={staffName} />
        <span className="sr-only">{SHELL_COPY.accountSecurity}</span>
      </Link>
    </header>
  );
}
