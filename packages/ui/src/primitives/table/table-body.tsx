import type { ComponentProps } from "react";

export type TableBodyProps = ComponentProps<"tbody">;

export function TableBody(bodyProps: TableBodyProps) {
  return <tbody data-slot="table-body" {...bodyProps} />;
}
