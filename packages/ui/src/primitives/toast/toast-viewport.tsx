"use client";

import { useSyncExternalStore } from "react";

import { cn } from "#helpers/cn.utils";
import { readServerToasts, readToasts, subscribeToToasts } from "#helpers/toast-store";
import type { ToastLabels } from "#primitives/toast/toast-labels-context";
import { ToastItem } from "#primitives/toast/toast-item";

export type ToastViewportProps = {
  labels: ToastLabels;
  className?: string;
};

/**
 * The polite live region the toasts appear in: across the top on phones, clear of the tab bar, and
 * in the top right corner from tablet width. It is always on the page so each new toast is announced.
 */
export function ToastViewport({ labels, className }: ToastViewportProps) {
  const toasts = useSyncExternalStore(subscribeToToasts, readToasts, readServerToasts);
  return (
    <section
      aria-label={labels.regionLabel}
      className={cn(
        "pointer-events-none fixed inset-x-4 top-4 z-50 sm:left-auto sm:w-full sm:max-w-sm",
        className,
      )}
    >
      <ol aria-live="polite" className="flex flex-col gap-2">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} dismissLabel={labels.dismissLabel} />
        ))}
      </ol>
    </section>
  );
}
