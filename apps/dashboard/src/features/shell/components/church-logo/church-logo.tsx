import logoMark from "@lbc/ui/assets/brand/lbc-mark.png";
import Image from "next/image";

import { CHURCH_LOGO_SIZE_PIXELS } from "@core/data/settings.data";

type ChurchLogoProps = {
  /** The uploaded logo's public URL, or null for the church mark. */
  logoUrl: string | null;
  className?: string;
};

/** The church's uploaded logo, or the gold church mark when none is set. Decorative: the name sits beside it. */
export function ChurchLogo({ logoUrl, className }: ChurchLogoProps) {
  if (logoUrl === null) {
    return <Image src={logoMark} alt="" priority className={className} />;
  }
  return (
    <Image
      src={logoUrl}
      alt=""
      width={CHURCH_LOGO_SIZE_PIXELS}
      height={CHURCH_LOGO_SIZE_PIXELS}
      unoptimized
      priority
      className={className}
    />
  );
}
