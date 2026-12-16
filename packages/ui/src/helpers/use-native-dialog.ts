"use client";

import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";

function readFocusedElement(): HTMLElement | null {
  return document.activeElement instanceof HTMLElement ? document.activeElement : null;
}

/**
 * Drives a native modal `<dialog>` from an `isOpen` prop: the browser makes the page behind it inert,
 * keeps focus inside and closes it on Escape. Focus goes back to whatever opened it.
 */
export function useNativeDialog(isOpen: boolean, onClose: () => void) {
  const [dialogElement, setDialogElement] = useState<HTMLDialogElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (dialogElement === null || dialogElement.open === isOpen) {
      return;
    }
    if (isOpen) {
      openerRef.current = readFocusedElement();
      dialogElement.showModal();
    } else {
      dialogElement.close();
    }
  }, [dialogElement, isOpen]);

  function handleClose(event: SyntheticEvent<HTMLDialogElement>) {
    // React passes a nested dialog's close (a confirm step inside this one) up the tree; only ours counts.
    if (event.target !== event.currentTarget) {
      return;
    }
    onClose();
    openerRef.current?.focus();
  }

  function closeDialog() {
    dialogElement?.close();
  }

  function closeOnBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    // The content fills the dialog, so a click that lands on the dialog itself is on the backdrop.
    if (event.target === event.currentTarget) {
      event.currentTarget.close();
    }
  }

  return {
    dialogElement,
    dialogRef: setDialogElement,
    handleClose,
    closeDialog,
    closeOnBackdropClick,
  };
}
