import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TextareaProps = ComponentProps<"textarea">;

const TEXTAREA_CLASS_NAME =
  "flex min-h-32 w-full min-w-0 rounded-md border border-input-border bg-input-background px-3 py-2 text-base text-foreground placeholder:text-input-placeholder focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm";

/** A multi-line text box with the same fill, border, focus ring and invalid state as Input. */
export function Textarea({ className, ...textareaProps }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(TEXTAREA_CLASS_NAME, className)}
      {...textareaProps}
    />
  );
}
