"use client";

import { Dialog } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { STAFF_COPY } from "@core/copy/staff.copy";
import type { DepartmentOption, StaffMember, StaffRoleActions } from "@core/types/staff.types";
import { StaffDetails } from "@features/settings/components/staff-details/staff-details";

type StaffDetailsDialogProps = {
  /** The account shown; kept after closing so the content stays while the dialog leaves. */
  staffMember: StaffMember | null;
  isOpen: boolean;
  onClose: () => void;
  departments: readonly DepartmentOption[];
  actions: StaffRoleActions;
};

/** A staff account's full details and actions, opened from its name in the staff table or cards. */
export function StaffDetailsDialog({
  staffMember,
  isOpen,
  onClose,
  departments,
  actions,
}: StaffDetailsDialogProps) {
  return (
    <Dialog
      isOpen={isOpen && staffMember !== null}
      onClose={onClose}
      title={staffMember?.fullName ?? ""}
      description={STAFF_COPY.detailsDescription}
      closeLabel={SHELL_COPY.closeDialog}
    >
      {staffMember === null ? null : (
        <StaffDetails staffMember={staffMember} departments={departments} actions={actions} />
      )}
    </Dialog>
  );
}
