"use client";

import { useState, useTransition } from "react";

import { Alert, Button, showToast } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import type { StaffRoleActions } from "@core/types/staff.types";
import type { StaffRoleChangeInput } from "@core/schemas/staff.schema";

type RemoveRoleButtonProps = {
  change: StaffRoleChangeInput;
  /** Full accessible name, for example "Remove Usher from Ama Mensah". */
  accessibleName: string;
  /** The toast after the role is removed, for example "Usher removed from Ama Mensah". */
  successMessage: string;
  revokeRole: StaffRoleActions["revokeRole"];
};

/** Removes one role at once; the page refreshes on success, a refusal is explained beside it. */
export function RemoveRoleButton({
  change,
  accessibleName,
  successMessage,
  revokeRole,
}: RemoveRoleButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function removeRole() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await revokeRole(change);
      startTransition(() => {
        if (result.ok) {
          showToast(successMessage);
          return;
        }
        setErrorMessage(result.error.message);
      });
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        onClick={removeRole}
        disabled={isPending}
        aria-busy={isPending}
        aria-label={accessibleName}
        className="self-start"
      >
        {isPending ? STAFF_COPY.removingRole : STAFF_COPY.removeRoleVisible}
      </Button>
      <div aria-live="assertive">
        {errorMessage ? <Alert variant="destructive">{errorMessage}</Alert> : null}
      </div>
    </div>
  );
}
