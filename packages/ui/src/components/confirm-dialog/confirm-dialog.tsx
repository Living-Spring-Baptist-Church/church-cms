"use client";

import { useEffect, useId, useRef, type ReactNode, type SyntheticEvent } from "react";

import { Alert } from "#primitives/alert/alert";
import { Button } from "#primitives/button/button";

export type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  /** Shown on the confirm button while the action runs. */
  pendingLabel: string;
  cancelLabel: string;
  isPending?: boolean;
  /** A plain message when the confirmed action failed. Never backend wording. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra content under the description, such as a field the action needs (a reason). */
  children?: ReactNode;
};

/**
 * Asks before a destructive action. A native modal dialog: it traps focus, starts on the safe
 * Cancel button, closes on Escape and returns focus to the button that opened it.
 */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  isPending = false,
  error = null,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Escape fires "cancel"; the caller's state decides whether the dialog closes.
  function handleEscape(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    if (!isPending) {
      onCancel();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      data-slot="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleEscape}
      className="m-auto w-full max-w-md rounded-lg border border-border bg-background p-6 text-foreground shadow-lg backdrop:bg-navy-950/60"
    >
      <div className="flex flex-col gap-4">
        <h2 id={titleId} className="text-lg font-semibold text-primary">
          {title}
        </h2>
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
        {children}
        {error ? (
          <Alert variant="destructive" role="alert">
            {error}
          </Alert>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onCancel} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
            aria-busy={isPending}
          >
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
