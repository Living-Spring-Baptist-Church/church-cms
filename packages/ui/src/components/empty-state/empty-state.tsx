import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "#helpers/cn.utils";
import { Illustration, type IllustrationName } from "#illustrations/illustration";

const emptyStateVariants = cva("flex flex-col gap-3 text-sm", {
  variants: {
    variant: {
      /** A bordered card with centred content, for a whole list or page section. */
      card: "items-center rounded-lg border border-border bg-card p-6 text-center text-card-foreground sm:p-8",
      /** A light dashed note, for a part of a screen that already sits inside a card. */
      compact: "rounded-md border border-dashed border-border p-4 text-muted-foreground",
    },
  },
  defaultVariants: {
    variant: "card",
  },
});

export type EmptyStateProps = VariantProps<typeof emptyStateVariants> & {
  /** Plain text that says what is missing, for example "No Sunday service has been recorded yet." */
  message: string;
  /** Decorative drawing above the message. */
  illustration?: IllustrationName;
  /** An optional next step, such as a link that adds the first record. */
  children?: ReactNode;
};

/** Shown when a screen loads fine but there is nothing to list yet. */
export function EmptyState({ message, illustration, variant, children }: EmptyStateProps) {
  const isCard = variant !== "compact";
  return (
    <div data-slot="empty-state" className={emptyStateVariants({ variant })}>
      {illustration === undefined ? null : <Illustration name={illustration} size="compact" />}
      <p className={cn(isCard && "max-w-prose text-muted-foreground")}>{message}</p>
      {children}
    </div>
  );
}
