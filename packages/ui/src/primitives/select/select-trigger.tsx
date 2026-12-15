"use client";

import { Icon as SelectIcon, Trigger, Value } from "@radix-ui/react-select";
import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";
import { Icon } from "#icons/icon";
import { FIELD_BOX_CLASS_NAME } from "#primitives/input/input";

export type SelectTriggerProps = Omit<ComponentProps<typeof Trigger>, "children"> & {
  /** Shown while nothing is chosen. */
  placeholder?: string | undefined;
  /** The chosen option's label. Given here, it is in the server HTML instead of arriving after hydration. */
  choiceLabel: string;
};

/** The closed dropdown: looks like a text field, shows the chosen label and a chevron. */
export function SelectTrigger({
  className,
  placeholder,
  choiceLabel,
  ...triggerProps
}: SelectTriggerProps) {
  return (
    <Trigger
      data-slot="select-trigger"
      className={cn(
        FIELD_BOX_CLASS_NAME,
        "cursor-pointer items-center justify-between gap-2 text-left data-placeholder:text-input-placeholder",
        className,
      )}
      {...triggerProps}
    >
      <span className="truncate">
        <Value placeholder={placeholder}>{choiceLabel}</Value>
      </span>
      <SelectIcon asChild>
        <Icon name="chevron-down" className="text-muted-foreground" />
      </SelectIcon>
    </Trigger>
  );
}
