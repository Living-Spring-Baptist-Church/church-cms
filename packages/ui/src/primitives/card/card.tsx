import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export const cardVariants = cva("flex flex-col border border-border bg-card text-card-foreground", {
  variants: {
    variant: {
      /** A soft, lifted card with padding, for content on its own. */
      elevated: "gap-6 rounded-xl py-6 shadow-soft",
      /** A flat, bordered card that matches a bordered table, for records listed beside one. */
      outlined: "overflow-hidden rounded-md",
    },
  },
  defaultVariants: {
    variant: "elevated",
  },
});

export type CardProps = ComponentProps<"div"> & VariantProps<typeof cardVariants>;

export function Card({ className, variant, ...cardProps }: CardProps) {
  return (
    <div data-slot="card" className={cn(cardVariants({ variant }), className)} {...cardProps} />
  );
}
