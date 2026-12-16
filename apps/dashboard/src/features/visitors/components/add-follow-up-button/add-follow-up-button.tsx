"use client";

import { useState } from "react";

import { Button } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { FollowUpAssignee, SaveFollowUpAction } from "@core/types/visitors.types";
import { FollowUpDialog } from "@features/visitors/components/follow-up-dialog/follow-up-dialog";
import { newFollowUpFormValues } from "@helpers/visitors.utils";

type AddFollowUpButtonProps = {
  memberId: string;
  visitorName: string;
  assignees: readonly FollowUpAssignee[] | null;
  saveFollowUp: SaveFollowUpAction;
};

/** MEM-02: opens the Add follow-up dialog for this visitor. */
export function AddFollowUpButton({
  memberId,
  visitorName,
  assignees,
  saveFollowUp,
}: AddFollowUpButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        aria-haspopup="dialog"
        className="self-start"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        {VISITORS_COPY.followUps.add}
      </Button>
      <FollowUpDialog
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
        }}
        followUp={newFollowUpFormValues(memberId)}
        visitorName={visitorName}
        assignees={assignees}
        saveFollowUp={saveFollowUp}
      />
    </>
  );
}
