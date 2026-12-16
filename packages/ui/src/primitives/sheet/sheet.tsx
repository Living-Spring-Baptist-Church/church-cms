"use client";

import { useId, type ReactNode } from "react";

import { cn } from "#helpers/cn.utils";
import { useNativeDialog } from "#helpers/use-native-dialog";
import { Icon } from "#icons/icon";
import { Button } from "#primitives/button/button";

export type SheetProps = {
  isOpen: boolean;
  /** Called whenever the sheet closes: Escape, the close button, a backdrop tap or `isOpen` turning false. */
  onClose: () => void;
  title: string;
  /** Accessible name of the close button, from the caller's copy file. */
  closeLabel: string;
  children: ReactNode;
  className?: string;
};

// Slides up from the bottom edge on open and back down on close. Enter and exit use ease-out, the
// exit is a little faster, and reduced motion keeps only the fade (the global rule makes it instant).
const SHEET_CLASS_NAME = cn(
  "fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-xl border-t border-border bg-popover p-0 text-popover-foreground shadow-soft",
  "transition-presence duration-sheet ease-out not-open:duration-sheet-exit",
  "not-open:opacity-0 not-open:motion-safe:translate-y-full",
  "starting:open:opacity-0 starting:open:motion-safe:translate-y-full",
  "backdrop:bg-sidebar/60 backdrop:transition-presence backdrop:duration-sheet backdrop:ease-out",
  "not-open:backdrop:opacity-0 starting:open:backdrop:opacity-0",
);

/**
 * A bottom sheet on the native modal dialog: the browser makes the page behind it inert, keeps
 * focus inside, and closes it on Escape. Focus goes back to whatever opened it.
 */
export function Sheet({ isOpen, onClose, title, closeLabel, children, className }: SheetProps) {
  const { dialogRef, handleClose, closeDialog, closeOnBackdropClick } = useNativeDialog(
    isOpen,
    onClose,
  );
  const titleId = useId();

  return (
    // Escape already closes the dialog natively; the click handler only adds tap-outside for pointers.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      onClick={closeOnBackdropClick}
      className={cn(SHEET_CLASS_NAME, className)}
    >
      <div className="flex flex-col gap-2 px-4 pt-2 pb-safe-area">
        <header className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <Button variant="ghost" size="icon" aria-label={closeLabel} onClick={closeDialog}>
            <Icon name="x" className="size-5" />
          </Button>
        </header>
        <div className="pb-4">{children}</div>
      </div>
    </dialog>
  );
}
