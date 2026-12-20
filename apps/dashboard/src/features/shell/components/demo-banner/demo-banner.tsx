import { cn, Icon } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { PAGE_INSET_CLASS_NAME } from "@core/data/shell.data";

/**
 * Notice shown on every dashboard page when APP_ENV is "demo". Uses a complementary landmark
 * rather than a banner so AppTopBar remains the page's single sticky header.
 */
export function DemoBanner() {
  return (
    <aside
      aria-label={SHELL_COPY.demoBannerLabel}
      className={cn(
        "flex w-full items-center justify-center gap-2 border-b border-warning/40 bg-warning-surface py-2 text-center text-xs font-medium text-foreground sm:text-sm",
        PAGE_INSET_CLASS_NAME,
      )}
    >
      <Icon name="info" className="text-warning" />
      <p role="status">{SHELL_COPY.demoBannerText}</p>
    </aside>
  );
}
