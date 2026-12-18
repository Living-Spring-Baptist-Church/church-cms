"use client";

import { useState } from "react";

import { Button, ConfirmDialog, showToast } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { useFormAction } from "@helpers/use-form-action";

type MemberPhotoRemoveButtonProps = {
  memberId: string;
  fullName: string;
  removePhoto: MemberProfileTabActions["removePhoto"];
};

/** LBC-63: removes the profile photo after a confirmation. */
export function MemberPhotoRemoveButton({
  memberId,
  fullName,
  removePhoto,
}: MemberPhotoRemoveButtonProps) {
  const copy = MEMBER_PROFILE_COPY.photo;
  const [isOpen, setIsOpen] = useState(false);
  const { errorMessage, isPending, runAction } = useFormAction();

  function confirmRemove() {
    runAction(
      () => removePhoto({ memberId }),
      () => {
        showToast(copy.removed(fullName));
        setIsOpen(false);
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
        {copy.remove}
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        title={copy.removeTitle(fullName)}
        description={copy.removeDescription}
        confirmLabel={copy.removeConfirm}
        pendingLabel={copy.removing}
        cancelLabel={copy.cancel}
        isPending={isPending}
        error={errorMessage}
        onConfirm={confirmRemove}
        onCancel={() => {
          setIsOpen(false);
        }}
      />
    </>
  );
}
