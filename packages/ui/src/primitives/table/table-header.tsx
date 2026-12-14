import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TableHeaderProps = ComponentProps<"thead">;

export function TableHeader({ className, ...headerProps }: TableHeaderProps) {
  return (
    <thead data-slot="table-header" className={cn("bg-secondary", className)} {...headerProps} />
  );
}
