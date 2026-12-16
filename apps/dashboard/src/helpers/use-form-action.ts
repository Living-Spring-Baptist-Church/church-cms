"use client";

import { useState, useTransition } from "react";

import type { ActionResult } from "@core/errors/app-error";

/**
 * Runs a server action from a form: pending while it runs, the plain error message when it fails, and
 * `onSuccess` with the data when it succeeds.
 */
export function useFormAction() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function runAction<TData>(
    action: () => Promise<ActionResult<TData>>,
    onSuccess: (data: TData) => void,
  ): void {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await action();
      // Updates after an await need their own transition, so the error shows when the button re-enables.
      startTransition(() => {
        if (result.ok) {
          onSuccess(result.data);
          return;
        }
        setErrorMessage(result.error.message);
      });
    });
  }

  return { errorMessage, isPending, runAction };
}
