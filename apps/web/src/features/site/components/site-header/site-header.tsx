import logoMark from "@lbc/ui/assets/brand/lbc-mark.png";
import Image from "next/image";
import Link from "next/link";

import { SITE_COPY } from "@core/copy/site.copy";
import { ROUTES } from "@core/data/routes.data";
import type { ChurchProfile } from "@core/types/church-profile.types";

// Rendered size of an uploaded logo; CSS scales it to the header height.
const LOGO_SIZE_PIXELS = 96;
const LOGO_CLASS_NAME = "h-12 w-auto";

type SiteHeaderProps = {
  profile: ChurchProfile;
};

/** The public site header: the church logo (or the gold mark) and name, linking home. */
export function SiteHeader({ profile }: SiteHeaderProps) {
  return (
    <header className="bg-sidebar text-sidebar-foreground">
      <Link
        href={ROUTES.home}
        aria-label={SITE_COPY.homeLinkLabel(profile.churchName)}
        className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:outline-none"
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
        <span className="font-display text-lg leading-tight">{profile.churchName}</span>
      </Link>
    </header>
  );
}
