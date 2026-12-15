"use client";

import { Item, ItemIndicator, ItemText } from "@radix-ui/react-select";
import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";
import { Icon } from "#icons/icon";

export type SelectItemProps = Omit<ComponentProps<typeof Item>, "children"> & {
  label: string;
};

/**
 * One choice in the open list. Hover and keyboard focus share the light navy highlight, the chosen
 * one shows a check, every row is a full 44px tap target, and a long label wraps instead of overflowing.
 */
export function SelectItem({ className, label, ...itemProps }: SelectItemProps) {
  return (
    <Item
      data-slot="select-item"
      className={cn(
        "relative flex min-h-11 w-full min-w-0 cursor-pointer items-center rounded-sm py-2 pr-3 pl-9 text-base wrap-break-word text-popover-foreground outline-none select-none md:text-sm",
        "data-highlighted:bg-option-highlight data-highlighted:text-option-highlight-foreground",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      {...itemProps}
    >
      <span className="absolute left-3 flex items-center">
        <ItemIndicator>
          <Icon name="check" />
        </ItemIndicator>
      </span>
      <ItemText>{label}</ItemText>
    </Item>
  );
}
