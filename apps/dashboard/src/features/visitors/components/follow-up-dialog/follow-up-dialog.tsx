"use client";

import { Dialog } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { SaveFollowUpInput } from "@core/schemas/visitors.schema";
import type { FollowUpAssignee, SaveFollowUpAction } from "@core/types/visitors.types";
import { FollowUpForm } from "@features/visitors/components/follow-up-form/follow-up-form";

type FollowUpDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  /** The follow-up to edit, or a new one (followupId null). Null renders an empty dialog. */
  followUp: SaveFollowUpInput | null;
  visitorName: string;
  assignees: readonly FollowUpAssignee[] | null;
  saveFollowUp: SaveFollowUpAction;
};

/** MEM-02: the Add follow-up or Edit follow-up dialog. It closes once the follow-up is saved. */
export function FollowUpDialog({
  isOpen,
  onClose,
  followUp,
  visitorName,
  assignees,
  saveFollowUp,
}: FollowUpDialogProps) {
  const copy = VISITORS_COPY.followUps;
  const isNew = followUp?.followupId === null;
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={isNew ? copy.addHeading : copy.editHeading}
      description={copy.formDescription}
      closeLabel={SHELL_COPY.closeDialog}
    >
      {followUp === null ? null : (
        <FollowUpForm
          // A new key per follow-up resets the form to that follow-up's saved values.
          key={followUp.followupId ?? followUp.memberId}
          initialValues={followUp}
          visitorName={visitorName}
          assignees={assignees}
          saveFollowUp={saveFollowUp}
          onSaved={onClose}
        />
      )}
    </Dialog>
  );
}
