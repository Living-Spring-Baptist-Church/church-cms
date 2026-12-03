import { cn } from "@lbc/ui";

import { initialsOf } from "@helpers/name.utils";

type StaffAvatarProps = {
  staffName: string;
  className?: string;
};

/** The signed-in person's initials in a gold circle. Decorative: the name is always in text nearby or in a label. */
export function StaffAvatar({ staffName, className }: StaffAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground",
        className,
      )}
    >
      {initialsOf(staffName)}
    </span>
  );
}
