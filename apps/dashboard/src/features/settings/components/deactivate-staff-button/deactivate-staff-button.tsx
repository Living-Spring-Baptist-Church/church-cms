"use client";

import { useState, useTransition } from "react";

import { Button, ConfirmDialog, showToast } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import type { StaffRoleActions } from "@core/types/staff.types";

type DeactivateStaffButtonProps = {
  staffId: string;
  fullName: string;
  deactivateStaff: StaffRoleActions["deactivateStaff"];
};

/** Asks for confirmation, then deactivates: the person is signed out and the record is kept. */
export function DeactivateStaffButton({
  staffId,
  fullName,
  deactivateStaff,
}: DeactivateStaffButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function closeDialog() {
    setIsOpen(false);
    setErrorMessage(null);
  }

  function confirmDeactivation() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await deactivateStaff({ staffId });
      // Updates after an await need their own transition, so the error shows when the buttons re-enable.
      startTransition(() => {
        if (result.ok) {
          setIsOpen(false);
          showToast(STAFF_COPY.deactivate.deactivated(fullName));
          return;
        }
        setErrorMessage(result.error.message);
      });
    });
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setIsOpen(true);
        }}
        aria-label={STAFF_COPY.deactivate.openFor(fullName)}
        className="self-start"
      >
        {STAFF_COPY.deactivate.open}
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        title={STAFF_COPY.deactivate.title(fullName)}
        description={STAFF_COPY.deactivate.description}
        confirmLabel={STAFF_COPY.deactivate.confirm}
        pendingLabel={STAFF_COPY.deactivate.confirming}
        cancelLabel={STAFF_COPY.deactivate.cancel}
        isPending={isPending}
        error={errorMessage}
        onConfirm={confirmDeactivation}
        onCancel={closeDialog}
      />
    </>
  );
}
