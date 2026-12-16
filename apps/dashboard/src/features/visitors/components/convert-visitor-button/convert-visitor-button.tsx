"use client";

import { useState, useTransition } from "react";

import { Button, ConfirmDialog, FormField, showToast } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { convertVisitorSchema } from "@core/schemas/visitors.schema";
import type { ConvertVisitorAction } from "@core/types/visitors.types";
import { toChurchIsoDate } from "@helpers/date.utils";

type ConvertVisitorButtonProps = {
  memberId: string;
  fullName: string;
  convertVisitor: ConvertVisitorAction;
};

/** MEM-02: confirms, with a join date that starts as today, then makes the visitor an active member. */
export function ConvertVisitorButton({
  memberId,
  fullName,
  convertVisitor,
}: ConvertVisitorButtonProps) {
  const copy = VISITORS_COPY.convert;
  const [isOpen, setIsOpen] = useState(false);
  const [joinedOn, setJoinedOn] = useState("");
  const [joinedOnError, setJoinedOnError] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setJoinedOn(toChurchIsoDate(new Date()));
    setIsOpen(true);
  }

  function closeDialog() {
    setIsOpen(false);
    setJoinedOnError(undefined);
    setErrorMessage(null);
  }

  function confirmConvert() {
    setErrorMessage(null);
    const parsed = convertVisitorSchema.safeParse({ memberId, joinedOn });
    if (!parsed.success) {
      setJoinedOnError(parsed.error.issues[0]?.message);
      return;
    }
    setJoinedOnError(undefined);
    startTransition(async () => {
      const result = await convertVisitor(parsed.data);
      startTransition(() => {
        if (result.ok) {
          closeDialog();
          showToast(copy.converted(fullName));
          return;
        }
        setErrorMessage(result.error.message);
      });
    });
  }

  return (
    <>
      <Button variant="outline" aria-haspopup="dialog" onClick={openDialog}>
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
        onConfirm={confirmConvert}
        onCancel={closeDialog}
      >
        <FormField
          label={copy.joinedOn}
          hint={copy.joinedOnHint}
          type="date"
          error={joinedOnError}
          value={joinedOn}
          disabled={isPending}
          onChange={(event) => {
            setJoinedOn(event.target.value);
          }}
        />
      </ConfirmDialog>
    </>
  );
}
