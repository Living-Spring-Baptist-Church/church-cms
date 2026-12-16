"use client";

import { useEffect, useState } from "react";

import { dismissToast, type Toast } from "#helpers/toast-store";
import { Icon } from "#icons/icon";
import { Alert } from "#primitives/alert/alert";
import { Button } from "#primitives/button/button";

/** Long enough to read a short sentence; hovering or focusing the toast holds it. */
export const TOAST_DURATION_MILLISECONDS = 5000;

type ToastItemProps = {
  toast: Toast;
  dismissLabel: string;
};

// Slides in from just above and fades, with ease-out; reduced motion keeps only the (instant) fade.
const TOAST_CLASS_NAME =
  "pointer-events-auto shadow-soft transition-presence duration-popover ease-out starting:opacity-0 starting:motion-safe:-translate-y-2";

/** One outcome message with a dismiss button. It leaves on its own unless the user is on it. */
export function ToastItem({ toast, dismissLabel }: ToastItemProps) {
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    if (isHeld) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      dismissToast(toast.id);
    }, TOAST_DURATION_MILLISECONDS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isHeld, toast.id]);

  return (
    // Hover and focus only hold the timer (WCAG 2.2.1); the toast itself is not a control.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <li
      onMouseEnter={() => {
        setIsHeld(true);
      }}
      onMouseLeave={() => {
        setIsHeld(false);
      }}
      onFocus={() => {
        setIsHeld(true);
      }}
      onBlur={() => {
        setIsHeld(false);
      }}
    >
      <Alert
        variant={toast.variant === "error" ? "destructive" : "success"}
        className={TOAST_CLASS_NAME}
      >
        <div className="flex items-center justify-between gap-2">
          <p>{toast.message}</p>
          <Button
            variant="ghost"
            size="icon"
            aria-label={dismissLabel}
            onClick={() => {
              dismissToast(toast.id);
            }}
            className="-my-2 shrink-0"
          >
            <Icon name="x" />
          </Button>
        </div>
      </Alert>
    </li>
  );
}
