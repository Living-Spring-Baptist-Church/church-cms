"use client";

import { createContext } from "react";

export type ToastLabels = {
  /** Names the toast region, from the app's copy file ("Notifications"). */
  readonly regionLabel: string;
  /** Accessible name of each toast's dismiss button ("Dismiss"). */
  readonly dismissLabel: string;
};

/** Set by the Toaster, so a Dialog can show toasts inside itself while the page behind is inert. */
export const ToastLabelsContext = createContext<ToastLabels | null>(null);
