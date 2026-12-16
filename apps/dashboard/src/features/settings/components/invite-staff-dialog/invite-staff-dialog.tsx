"use client";

import { useState } from "react";

import { Button, Dialog } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { STAFF_COPY } from "@core/copy/staff.copy";
import type { ActionResult } from "@core/errors/app-error";
import type { InviteStaffInput } from "@core/schemas/staff.schema";
import type { DepartmentOption } from "@core/types/staff.types";
import { InviteStaffForm } from "@features/settings/components/invite-staff-form/invite-staff-form";

type InviteStaffDialogProps = {
  departments: readonly DepartmentOption[];
  inviteStaff: (input: InviteStaffInput) => Promise<ActionResult>;
};

/** SET-02: the Invite staff button and the invite form in a dialog, which closes once the invite is sent. */
export function InviteStaffDialog({ departments, inviteStaff }: InviteStaffDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  function closeDialog() {
    setIsOpen(false);
  }

  return (
    <>
      <Button
        aria-haspopup="dialog"
        onClick={() => {
          setIsOpen(true);
        }}
        className="self-start"
      >
        {STAFF_COPY.invite.open}
      </Button>
      <Dialog
        isOpen={isOpen}
        onClose={closeDialog}
        title={STAFF_COPY.invite.heading}
        description={STAFF_COPY.invite.description}
        closeLabel={SHELL_COPY.closeDialog}
      >
        <InviteStaffForm
          departments={departments}
          inviteStaff={inviteStaff}
          onInvited={closeDialog}
        />
      </Dialog>
    </>
  );
}
