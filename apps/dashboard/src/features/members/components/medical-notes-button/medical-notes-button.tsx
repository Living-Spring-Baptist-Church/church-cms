"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, Dialog, showToast, TextareaField } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { MEMBER_NOTE_MAX_LENGTH } from "@core/data/member-profile.data";
import {
  memberMedicalNotesFormSchema,
  type MemberMedicalNotesFormInput,
  type MemberMedicalNotesFormValues,
} from "@core/schemas/member-profile.schema";
import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FormActionFooter } from "@features/visitors/components/form-action-footer/form-action-footer";
import { useFormAction } from "@helpers/use-form-action";

type MedicalNotesButtonProps = {
  memberId: string;
  fullName: string;
  initialValues: MemberMedicalNotesFormInput;
  saveMedicalNotes: MemberProfileTabActions["saveMedicalNotes"];
};

/** LBC-63: edits the allergies and medical notes in a modal. Both are replaced on save. */
export function MedicalNotesButton({
  memberId,
  fullName,
  initialValues,
  saveMedicalNotes,
}: MedicalNotesButtonProps) {
  const copy = MEMBER_PROFILE_COPY;
  const [isOpen, setIsOpen] = useState(false);
  const { errorMessage, isPending, runAction } = useFormAction();
  const form = useForm<MemberMedicalNotesFormInput, unknown, MemberMedicalNotesFormValues>({
    resolver: zodResolver(memberMedicalNotesFormSchema),
    defaultValues: initialValues,
  });

  function close() {
    setIsOpen(false);
    form.reset(initialValues);
  }

  const submit = form.handleSubmit((notes) => {
    runAction(
      () => saveMedicalNotes({ memberId, notes }),
      () => {
        showToast(copy.medical.saved(fullName));
        form.reset(notes);
        setIsOpen(false);
      },
    );
  });

  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        className="self-start"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        {copy.medical.edit}
      </Button>
      <Dialog
        isOpen={isOpen}
        onClose={close}
        title={copy.medical.dialogTitle}
        description={copy.medical.dialogDescription}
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
            label={copy.fields.allergies}
            maxLength={MEMBER_NOTE_MAX_LENGTH}
            error={form.formState.errors.allergies?.message}
            {...form.register("allergies")}
          />
          <TextareaField
            label={copy.fields.medicalNotes}
            maxLength={MEMBER_NOTE_MAX_LENGTH}
            error={form.formState.errors.medicalNotes?.message}
            {...form.register("medicalNotes")}
          />
          <FormActionFooter
            errorMessage={errorMessage}
            isPending={isPending}
            submitLabel={copy.medical.submit}
            pendingLabel={copy.medical.submitting}
          />
        </form>
      </Dialog>
    </>
  );
}
