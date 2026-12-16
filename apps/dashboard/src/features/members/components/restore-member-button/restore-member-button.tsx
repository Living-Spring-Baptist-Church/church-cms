"use client";

import { useState, useTransition } from "react";

import { Alert, Button, showToast } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { RestoreMemberAction } from "@core/types/members.types";

type RestoreMemberButtonProps = {
  memberId: string;
  fullName: string;
  restoreMember: RestoreMemberAction;
};

/** MEM-05: brings an archived member back to the list. Super admin only; the page hides it from others. */
export function RestoreMemberButton({
  memberId,
  fullName,
  restoreMember,
}: RestoreMemberButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const copy = MEMBERS_COPY.restore;

  function restore() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await restoreMember({ memberId });
      startTransition(() => {
        if (result.ok) {
          showToast(copy.restored(fullName));
          return;
        }
        setErrorMessage(result.error.message);
      });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Button onClick={restore} disabled={isPending} aria-busy={isPending} className="self-start">
        {isPending ? copy.restoring : copy.open}
      </Button>
      <div aria-live="polite">
        {errorMessage === null ? null : <Alert variant="destructive">{errorMessage}</Alert>}
      </div>
    </div>
  );
}
