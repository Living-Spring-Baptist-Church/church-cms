import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TableCaptionProps = ComponentProps<"caption">;

/** Says what the table holds. Screen readers announce it when the table is reached. */
export function TableCaption({ className, ...captionProps }: TableCaptionProps) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...captionProps}
    />
  );
}
