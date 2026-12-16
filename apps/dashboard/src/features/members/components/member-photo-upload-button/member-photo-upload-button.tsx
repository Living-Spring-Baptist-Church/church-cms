"use client";

import { useRef, useState, type SubmitEvent } from "react";

import { Button, Dialog, FormField, showToast } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { MEMBER_PHOTO_ACCEPT, MEMBER_PHOTO_FORM_FIELDS } from "@core/data/member-profile.data";
import { memberPhotoFileSchema } from "@core/schemas/member-profile.schema";
import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FormActionFooter } from "@features/visitors/components/form-action-footer/form-action-footer";
import { useFormAction } from "@helpers/use-form-action";

type MemberPhotoUploadButtonProps = {
  memberId: string;
  fullName: string;
  hasPhoto: boolean;
  uploadPhoto: MemberProfileTabActions["uploadPhoto"];
};

/** LBC-63: Add photo or Change photo, picking the file in a modal. */
export function MemberPhotoUploadButton({
  memberId,
  fullName,
  hasPhoto,
  uploadPhoto,
}: MemberPhotoUploadButtonProps) {
  const copy = MEMBER_PROFILE_COPY.photo;
  const [isOpen, setIsOpen] = useState(false);
  const [fileError, setFileError] = useState<string | undefined>(undefined);
  const { errorMessage, isPending, runAction } = useFormAction();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function close() {
    setIsOpen(false);
    setFileError(undefined);
  }

  function submitPhoto(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = memberPhotoFileSchema.safeParse(fileInputRef.current?.files?.[0] ?? null);
    if (!parsed.success) {
      setFileError(parsed.error.issues[0]?.message);
      return;
    }
    setFileError(undefined);
    const formData = new FormData();
    formData.set(MEMBER_PHOTO_FORM_FIELDS.memberId, memberId);
    formData.set(MEMBER_PHOTO_FORM_FIELDS.photo, parsed.data);
    runAction(
      () => uploadPhoto(formData),
      () => {
        showToast(copy.saved(fullName));
        close();
      },
    );
  }

  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        {hasPhoto ? copy.change : copy.add}
      </Button>
      <Dialog
        isOpen={isOpen}
        onClose={close}
        title={copy.dialogTitle}
        description={copy.dialogDescription}
        closeLabel={SHELL_COPY.closeDialog}
      >
        <form method="post" onSubmit={submitPhoto} noValidate className="flex flex-col gap-4">
          <FormField
            label={copy.fileLabel}
            type="file"
            name={MEMBER_PHOTO_FORM_FIELDS.photo}
            ref={fileInputRef}
            accept={MEMBER_PHOTO_ACCEPT}
            error={fileError}
            className="py-2"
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
