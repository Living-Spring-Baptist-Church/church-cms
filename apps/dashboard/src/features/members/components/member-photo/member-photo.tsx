import Image from "next/image";

import { Icon } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { MEMBER_PHOTO_SIZE_PIXELS } from "@core/data/member-profile.data";

type MemberPhotoProps = {
  /** A short-lived signed link to the private photo, or null when there is none. */
  photoUrl: string | null;
  fullName: string;
};

/** The member's profile photo, or a plain placeholder. */
export function MemberPhoto({ photoUrl, fullName }: MemberPhotoProps) {
  const copy = MEMBER_PROFILE_COPY.overview;
  if (photoUrl === null) {
    return (
      <div className="flex size-24 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon name="user-round" className="size-10" />
        <span className="sr-only">{copy.noPhoto}</span>
      </div>
    );
  }
  return (
    <Image
      // A signed link expires and is private, so it is shown as is rather than through the image optimiser.
      unoptimized
      src={photoUrl}
      alt={copy.photoAlt(fullName)}
      width={MEMBER_PHOTO_SIZE_PIXELS}
      height={MEMBER_PHOTO_SIZE_PIXELS}
      className="size-24 shrink-0 rounded-full object-cover"
    />
  );
}
