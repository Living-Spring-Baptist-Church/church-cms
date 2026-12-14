import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "#helpers/cn.utils";
import { EmptyIllustration } from "#illustrations/empty-illustration";
import { ErrorIllustration } from "#illustrations/error-illustration";
import { NotFoundIllustration } from "#illustrations/not-found-illustration";

const ILLUSTRATIONS = {
  "not-found": NotFoundIllustration,
  error: ErrorIllustration,
  empty: EmptyIllustration,
} as const;

export type IllustrationName = keyof typeof ILLUSTRATIONS;

export const ILLUSTRATION_NAMES = Object.keys(ILLUSTRATIONS) as readonly IllustrationName[];

// Every drawing shares one 240 by 180 canvas, so all of them scale the same way.
const ILLUSTRATION_VIEW_BOX = "0 0 240 180";

const illustrationVariants = cva("h-auto max-w-full shrink-0", {
  variants: {
    size: {
      default: "w-illustration",
      compact: "w-illustration-compact",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

export type IllustrationProps = VariantProps<typeof illustrationVariants> & {
  name: IllustrationName;
  className?: string;
};

/**
 * Decorative line art for page states, drawn in house. Colours come only from theme tokens (lines in
 * the foreground colour, gold highlights, a soft accent backdrop), so it follows light and dark themes.
 */
export function Illustration({ name, size, className }: IllustrationProps) {
  const Drawing = ILLUSTRATIONS[name];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={ILLUSTRATION_VIEW_BOX}
      aria-hidden="true"
      focusable="false"
      data-slot="illustration"
      data-illustration={name}
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(illustrationVariants({ size }), "stroke-foreground", className)}
    >
      <Drawing />
    </svg>
  );
}
