/** The phone tab bar holds this many modules beside the More button; the rest go in the sheet. */
export const TAB_BAR_MODULE_LIMIT = 4;

/** Greeting boundaries, as 24 hour clock hours in church time. */
export const AFTERNOON_START_HOUR = 12;
export const EVENING_START_HOUR = 17;

/** The page gutter: 1rem from the sidebar edge on tablet and desktop, and from the screen edge on phones. The top bar uses it too. */
export const PAGE_INSET_CLASS_NAME = "px-4";

/** The <main> of every dashboard page: left aligned beside the sidebar, inset by the page gutter. */
export const PAGE_MAIN_CLASS_NAME = `flex w-full flex-col gap-8 py-6 md:py-8 ${PAGE_INSET_CLASS_NAME}`;

/** Ghost buttons on the navy sidebar and top bar: light text, a faint hover and a gold focus ring. */
export const SIDEBAR_GHOST_BUTTON_CLASS_NAME =
  "text-sidebar-foreground hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground focus-visible:ring-sidebar-active focus-visible:ring-offset-sidebar";

/** The <main> of a page shown outside the shell (not found, errors): its content centred on the screen. */
export const STATE_PAGE_MAIN_CLASS_NAME =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-4 py-12";
