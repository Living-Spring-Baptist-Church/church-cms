import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TableRowProps = ComponentProps<"tr">;

// Rows stay still: no hover or colour transition, because a list is read, not pressed (frontend.md §16).
export function TableRow({ className, ...rowProps }: TableRowProps) {
  return (
    <tr
      data-slot="table-row"
      className={cn("border-b border-border last:border-b-0", className)}
      {...rowProps}
    />
  );
}
