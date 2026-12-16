"use client";

import { Content, Portal, Viewport } from "@radix-ui/react-select";
import { use, type ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";
import { DialogPortalContext } from "#primitives/dialog/dialog-portal-context";

/** Gap between the field and the open list, in pixels (Radix takes a number). */
const CONTENT_SIDE_OFFSET = 4;

export type SelectContentProps = ComponentProps<typeof Content>;

// Opens below the field, at least as wide as it and never wider or taller than the room on screen.
// The list fades in and grows from the field with ease-out; reduced motion keeps only the (instant)
// fade. Radix unmounts it on close, so there is no exit to animate.
const CONTENT_CLASS_NAME = cn(
  "relative z-50 max-h-select-available-height max-w-select-available-width min-w-select-trigger overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-soft",
  "origin-select transition-fade-scale duration-popover ease-out",
  "starting:opacity-0 starting:motion-safe:scale-95",
);

/**
 * The open dropdown list, portalled to the page body so no container clips it, or into the open
 * Dialog when the field is in one, since the page behind a modal dialog is inert.
 */
export function SelectContent({ className, children, ...contentProps }: SelectContentProps) {
  const dialogElement = use(DialogPortalContext);
  return (
    <Portal container={dialogElement ?? undefined}>
      <Content
        data-slot="select-content"
        position="popper"
        sideOffset={CONTENT_SIDE_OFFSET}
        className={cn(CONTENT_CLASS_NAME, className)}
        {...contentProps}
      >
        <Viewport className="p-1">{children}</Viewport>
      </Content>
    </Portal>
  );
}
