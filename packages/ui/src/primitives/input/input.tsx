import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

/** The box every text-like field shares (inputs and select triggers): fill, border, focus ring, invalid state. */
export const FIELD_BOX_CLASS_NAME =
  "flex h-11 min-w-0 rounded-md border border-input-border bg-input-background px-3 text-base text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm";

export type InputProps = ComponentProps<"input">;

export function Input({ className, type = "text", ...inputProps }: InputProps) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(FIELD_BOX_CLASS_NAME, "w-full placeholder:text-input-placeholder", className)}
      {...inputProps}
    />
  );
}
