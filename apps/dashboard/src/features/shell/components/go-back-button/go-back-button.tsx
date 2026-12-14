"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";

import { Button } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { ROUTES } from "@core/data/routes.data";

/** Returns to the previous page. A tab opened straight on this page has none, so it goes to the Dashboard. */
export function GoBackButton() {
  const router = useRouter();
  const hasNavigatedRef = useRef(false);

  // A double click would otherwise step back twice and skip a page.
  function goBack() {
    if (hasNavigatedRef.current) {
      return;
    }
    hasNavigatedRef.current = true;
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push(ROUTES.home);
  }

  return (
    <Button type="button" variant="outline" onClick={goBack}>
      {AUTH_COPY.errors.goBack}
    </Button>
  );
}
