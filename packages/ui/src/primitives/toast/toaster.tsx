"use client";

import type { ReactNode } from "react";

import { ToastLabelsContext } from "#primitives/toast/toast-labels-context";
import { ToastViewport } from "#primitives/toast/toast-viewport";

export type ToasterProps = {
  regionLabel: string;
  dismissLabel: string;
  children: ReactNode;
};

/**
 * Wraps the app once, in the root layout, and shows every toast from `showToast()`. While a modal
 * dialog is open the page is inert, so the open Dialog shows the toasts instead and this one hides.
 */
export function Toaster({ regionLabel, dismissLabel, children }: ToasterProps) {
  const labels = { regionLabel, dismissLabel };
  return (
    <ToastLabelsContext value={labels}>
      {children}
      <ToastViewport labels={labels} className="modal-open:hidden" />
    </ToastLabelsContext>
  );
}
