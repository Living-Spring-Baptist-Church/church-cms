"use client";

import { useRouter } from "next/navigation";

import { Button } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { ROUTES } from "@core/data/routes.data";

/** Returns to the previous page. A tab opened straight on this page has none, so it goes to the Dashboard. */
export function GoBackButton() {
  const router = useRouter();

  function goBack() {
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
