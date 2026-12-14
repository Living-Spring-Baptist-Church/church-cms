import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

export type TableProps = ComponentProps<"table"> & {
  /**
   * Names the scroll container for assistive technology and makes it focusable, so keyboard users
   * can scroll a table wider than the screen. Leave it out for tables that always fit.
   */
  scrollLabel?: string;
};

/** A real data table. It scrolls sideways inside its own container, never the page. */
export function Table({ className, scrollLabel, ...tableProps }: TableProps) {
  const scrollRegionProps =
    scrollLabel === undefined
      ? {}
      : ({ role: "region", "aria-label": scrollLabel, tabIndex: 0 } as const);
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      {...scrollRegionProps}
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...tableProps}
      />
    </div>
  );
}
