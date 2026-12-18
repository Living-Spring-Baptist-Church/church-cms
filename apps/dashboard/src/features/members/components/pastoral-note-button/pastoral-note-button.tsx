"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, Dialog, showToast, TextareaField } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { MEMBER_NOTE_MAX_LENGTH } from "@core/data/member-profile.data";
import {
  pastoralNoteFormSchema,
  type PastoralNoteFormInput,
  type PastoralNoteFormValues,
} from "@core/schemas/member-profile.schema";
import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FormActionFooter } from "@features/visitors/components/form-action-footer/form-action-footer";
import { useFormAction } from "@helpers/use-form-action";

type PastoralNoteButtonProps = {
  memberId: string;
  fullName: string;
  addPastoralNote: MemberProfileTabActions["addPastoralNote"];
};

const EMPTY_NOTE: PastoralNoteFormInput = { body: "" };

/** LBC-63: the pastor adds a note in a modal. Notes are append-only. */
export function PastoralNoteButton({
  memberId,
  fullName,
  addPastoralNote,
}: PastoralNoteButtonProps) {
  const copy = MEMBER_PROFILE_COPY.pastoral;
  const [isOpen, setIsOpen] = useState(false);
  const { errorMessage, isPending, runAction } = useFormAction();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PastoralNoteFormInput, unknown, PastoralNoteFormValues>({
    resolver: zodResolver(pastoralNoteFormSchema),
    defaultValues: EMPTY_NOTE,
  });

  function close() {
    setIsOpen(false);
    reset(EMPTY_NOTE);
  }

  const submit = handleSubmit((note) => {
    runAction(
      () => addPastoralNote({ memberId, note }),
      () => {
        showToast(copy.saved(fullName));
        close();
      },
    );
  });

  return (
    <>
      <Button
        aria-haspopup="dialog"
        className="self-start"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        {copy.add}
      </Button>
      <Dialog
        isOpen={isOpen}
        onClose={close}
        title={copy.dialogTitle}
        description={copy.dialogDescription}
        closeLabel={SHELL_COPY.closeDialog}
      >
        <form
          method="post"
          onSubmit={(event) => {
            void submit(event);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <TextareaField
            label={MEMBER_PROFILE_COPY.fields.pastoralNote}
            maxLength={MEMBER_NOTE_MAX_LENGTH}
            error={errors.body?.message}
            {...register("body")}
          />
          <FormActionFooter
            errorMessage={errorMessage}
            isPending={isPending}
            submitLabel={copy.submit}
            pendingLabel={copy.submitting}
          />
        </form>
      </Dialog>
    </>
  );
}
