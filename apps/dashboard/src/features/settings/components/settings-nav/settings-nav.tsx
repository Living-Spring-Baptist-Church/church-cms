import Link from "next/link";

import { cn } from "@lbc/ui";

import { SETTINGS_COPY } from "@core/copy/settings.copy";
import { SETTINGS_SECTIONS } from "@core/data/settings.data";

type SettingsNavProps = {
  /** The section whose page is showing. */
  currentSectionId: (typeof SETTINGS_SECTIONS)[number]["id"];
};

/** Links between the settings pages, above each page's heading. */
export function SettingsNav({ currentSectionId }: SettingsNavProps) {
  return (
    <nav aria-label={SETTINGS_COPY.navigationLabel} className="border-b border-border">
      <ul className="-mb-px flex gap-2 overflow-x-auto">
        {SETTINGS_SECTIONS.map((section) => {
          const isCurrent = section.id === currentSectionId;
          return (
            <li key={section.id}>
              <Link
                href={section.href}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  isCurrent
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
