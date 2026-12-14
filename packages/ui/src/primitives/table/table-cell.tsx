import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TableCellProps = ComponentProps<"td">;

export function TableCell({ className, ...cellProps }: TableCellProps) {
  return (
    <td data-slot="table-cell" className={cn("px-3 py-3 align-middle", className)} {...cellProps} />
  );
}
