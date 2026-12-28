import Link from "next/link";

import { SITE_COPY } from "@core/copy/site.copy";
import { FOOTER_NAV_LINKS } from "@core/data/site.data";
import type { ChurchProfile } from "@core/types/church-profile.types";

type SiteFooterProps = {
  profile: ChurchProfile;
};

/** The public site footer with church name, optional location and real legal links. */
export function SiteFooter({ profile }: SiteFooterProps) {
  const currentYear = new Date().getUTCFullYear();
  return (
    <footer className="border-t border-border bg-card text-muted-foreground">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-foreground">
            {SITE_COPY.footer.copyright(profile.churchName, currentYear)}
          </p>
          {profile.location === null ? null : <p className="text-sm">{profile.location}</p>}
        </div>
        <nav aria-label={SITE_COPY.footer.navigationLabel}>
          <ul className="flex flex-wrap items-center gap-6">
            {FOOTER_NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-sm text-link underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
