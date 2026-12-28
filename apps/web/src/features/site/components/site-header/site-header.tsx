import logoMark from "@lbc/ui/assets/brand/lbc-mark.png";
import { ThemeToggle } from "@lbc/ui";
import Image from "next/image";
import Link from "next/link";

import { SITE_COPY } from "@core/copy/site.copy";
import { ROUTES } from "@core/data/routes.data";
import { WEB_THEME_STORAGE_KEY } from "@core/data/site.data";
import type { ChurchProfile } from "@core/types/church-profile.types";

// Rendered size of an uploaded logo; CSS scales it to the header height.
const LOGO_SIZE_PIXELS = 96;
const LOGO_CLASS_NAME = "h-12 w-auto";

type SiteHeaderProps = {
  profile: ChurchProfile;
};

/** The public site header: skip link, church logo (or gold mark), name and theme toggle. */
export function SiteHeader({ profile }: SiteHeaderProps) {
  return (
    <header className="bg-sidebar text-sidebar-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-sidebar-active focus:px-4 focus:py-2 focus:font-medium focus:text-brand-foreground focus:outline-none"
      >
        {SITE_COPY.skipToContent}
      </a>
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link
          href={ROUTES.home}
          aria-label={SITE_COPY.homeLinkLabel(profile.churchName)}
          className="flex min-h-11 items-center gap-3 rounded-md pr-2 focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:outline-none"
        >
          {profile.logoUrl === null ? (
            <Image src={logoMark} alt="" priority className={LOGO_CLASS_NAME} />
          ) : (
            <Image
              src={profile.logoUrl}
              alt=""
              width={LOGO_SIZE_PIXELS}
              height={LOGO_SIZE_PIXELS}
              unoptimized
              priority
              className={LOGO_CLASS_NAME}
            />
          )}
          <span className="font-display text-base leading-tight sm:text-lg">
            {profile.churchName}
          </span>
        </Link>
        <ThemeToggle
          storageKey={WEB_THEME_STORAGE_KEY}
          label={SITE_COPY.darkThemeToggle}
          className="size-11 shrink-0 text-sidebar-foreground hover:bg-navy-900 hover:text-sidebar-active focus-visible:ring-sidebar-active"
        />
      </div>
    </header>
  );
}
