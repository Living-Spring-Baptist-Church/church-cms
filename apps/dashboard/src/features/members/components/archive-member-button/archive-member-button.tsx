"use client";

import { useState, useTransition } from "react";

import { Button, ConfirmDialog, FormField, showToast } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_ARCHIVE_REASON_MAX_LENGTH } from "@core/data/members.data";
import { archiveMemberSchema } from "@core/schemas/members.schema";
import type { ArchiveMemberAction } from "@core/types/members.types";

type ArchiveMemberButtonProps = {
  memberId: string;
  fullName: string;
  archiveMember: ArchiveMemberAction;
};

/** MEM-05: asks for confirmation and a reason, then archives. The record and its history are kept. */
export function ArchiveMemberButton({
  memberId,
  fullName,
  archiveMember,
}: ArchiveMemberButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const copy = MEMBERS_COPY.archive;

  function closeDialog() {
    setIsOpen(false);
    setReason("");
    setReasonError(undefined);
    setErrorMessage(null);
  }

  function confirmArchive() {
    setErrorMessage(null);
    const parsed = archiveMemberSchema.safeParse({ memberId, reason });
    if (!parsed.success) {
      setReasonError(parsed.error.issues[0]?.message);
      return;
    }
    setReasonError(undefined);
    startTransition(async () => {
      const result = await archiveMember(parsed.data);
      // Updates after an await need their own transition, so the error shows when the buttons re-enable.
      startTransition(() => {
        if (result.ok) {
          closeDialog();
          showToast(copy.archived(fullName));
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
      >
        {copy.open}
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        title={copy.title(fullName)}
        description={copy.description}
        confirmLabel={copy.confirm}
        pendingLabel={copy.confirming}
        cancelLabel={copy.cancel}
        isPending={isPending}
        error={errorMessage}
        onConfirm={confirmArchive}
        onCancel={closeDialog}
      >
        <FormField
          label={copy.reasonLabel}
          hint={copy.reasonHint}
          error={reasonError}
          value={reason}
          maxLength={MEMBER_ARCHIVE_REASON_MAX_LENGTH}
          required
          autoComplete="off"
          disabled={isPending}
          onChange={(event) => {
            setReason(event.target.value);
          }}
        />
      </ConfirmDialog>
    </>
  );
}
