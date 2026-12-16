"use client";

import { use, useId, type ReactNode } from "react";

import { cn } from "#helpers/cn.utils";
import { useNativeDialog } from "#helpers/use-native-dialog";
import { Icon } from "#icons/icon";
import { Button } from "#primitives/button/button";
import { DialogPortalContext } from "#primitives/dialog/dialog-portal-context";
import { ToastLabelsContext } from "#primitives/toast/toast-labels-context";
import { ToastViewport } from "#primitives/toast/toast-viewport";

export type DialogProps = {
  isOpen: boolean;
  /** Called whenever the dialog closes: Escape, the close button, a backdrop tap or `isOpen` turning false. */
  onClose: () => void;
  title: string;
  /** One plain sentence under the title, read out with it. */
  description?: string;
  /** Accessible name of the close button, from the caller's copy file. */
  closeLabel: string;
  children: ReactNode;
  className?: string;
};

// Phones get a bottom sheet that slides up, like Sheet; from tablet width a centred card that fades and
// grows from 95%. Enter and exit use ease-out and reduced motion keeps only the (instant) fade.
const DIALOG_CLASS_NAME = cn(
  "fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overflow-y-auto rounded-t-xl border-t border-border bg-popover p-0 text-popover-foreground shadow-soft",
  "md:inset-0 md:m-auto md:max-w-lg md:rounded-lg md:border",
  "transition-presence duration-sheet ease-out not-open:duration-sheet-exit",
  "md:duration-dialog-enter md:not-open:duration-dialog-exit",
  "not-open:opacity-0 not-open:motion-safe:translate-y-full",
  "md:not-open:motion-safe:translate-y-0 md:not-open:motion-safe:scale-95",
  "starting:open:opacity-0 starting:open:motion-safe:translate-y-full",
  "md:starting:open:motion-safe:translate-y-0 md:starting:open:motion-safe:scale-95",
  "backdrop:bg-sidebar/60 backdrop:transition-presence backdrop:duration-sheet backdrop:ease-out",
  "not-open:backdrop:opacity-0 starting:open:backdrop:opacity-0",
);

/**
 * A modal for a short task (a form, a record's details) on the native modal dialog: the page behind
 * is inert, focus stays inside, Escape closes it and focus goes back to whatever opened it.
 */
export function Dialog({
  isOpen,
  onClose,
  title,
  description,
  closeLabel,
  children,
  className,
}: DialogProps) {
  const { dialogElement, dialogRef, handleClose, closeDialog, closeOnBackdropClick } =
    useNativeDialog(isOpen, onClose);
  const toastLabels = use(ToastLabelsContext);
  const titleId = useId();
  const descriptionId = useId();

  return (
    // Escape already closes the dialog natively; the click handler only adds tap-outside for pointers.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      data-slot="dialog"
      aria-labelledby={titleId}
      aria-describedby={description === undefined ? undefined : descriptionId}
      onClose={handleClose}
      onClick={closeOnBackdropClick}
      className={cn(DIALOG_CLASS_NAME, className)}
    >
      <div className="flex flex-col gap-4 px-4 pt-2 pb-safe-area md:p-6">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1 pt-2 md:pt-0">
            <h2 id={titleId} className="text-lg font-semibold text-primary">
              {title}
            </h2>
            {description === undefined ? null : (
              <p id={descriptionId} className="text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={closeLabel}
            onClick={closeDialog}
            className="shrink-0 md:-mt-2 md:-mr-2"
          >
            <Icon name="x" className="size-5" />
          </Button>
        </header>
        <div className="pb-4 md:pb-0">
          <DialogPortalContext value={dialogElement}>{children}</DialogPortalContext>
        </div>
      </div>
      {toastLabels === null || !isOpen ? null : <ToastViewport labels={toastLabels} />}
    </dialog>
  );
}
