import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TableHeadProps = ComponentProps<"th">;

/** A header cell. Pass `scope="col"` for a column header and `scope="row"` for a row header. */
export function TableHead({ className, ...headProps }: TableHeadProps) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-11 px-3 text-left align-middle font-medium whitespace-nowrap text-foreground",
        className,
      )}
      {...headProps}
    />
  );
}
