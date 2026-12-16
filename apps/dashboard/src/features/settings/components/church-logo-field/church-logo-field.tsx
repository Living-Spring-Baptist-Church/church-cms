"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { Button, FormField } from "@lbc/ui";

import { SETTINGS_COPY } from "@core/copy/settings.copy";
import { CHURCH_LOGO_ACCEPT, CHURCH_LOGO_SIZE_PIXELS } from "@core/data/settings.data";
import { churchLogoFileSchema } from "@core/schemas/settings.schema";

type ChosenLogo = {
  readonly file: File;
  readonly previewUrl: string;
};

type ChurchLogoFieldProps = {
  /** The saved logo's public URL, or null when none is saved or it was removed. */
  savedLogoUrl: string | null;
  /** A valid new image was chosen, or null when the choice was cleared. */
  onFileChange: (file: File | null) => void;
  /** Remove was pressed: no logo after saving. */
  onRemove: () => void;
};

const copy = SETTINGS_COPY.church.logo;

/** SET-01 logo: checks type and size in the browser, previews the image and can remove it. */
export function ChurchLogoField({ savedLogoUrl, onFileChange, onRemove }: ChurchLogoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosenLogo, setChosenLogo] = useState<ChosenLogo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);

  // The preview URL holds the file in memory until it is released.
  useEffect(
    () => () => {
      if (chosenLogo !== null) {
        URL.revokeObjectURL(chosenLogo.previewUrl);
      }
    },
    [chosenLogo],
  );

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.item(0) ?? null;
    if (file === null) {
      return;
    }
    const checked = churchLogoFileSchema.safeParse(file);
    if (!checked.success) {
      event.target.value = "";
      setErrorMessage(checked.error.issues[0]?.message);
      return;
    }
    setErrorMessage(undefined);
    setChosenLogo({ file, previewUrl: URL.createObjectURL(file) });
    onFileChange(file);
  }

  function removeLogo() {
    if (inputRef.current !== null) {
      inputRef.current.value = "";
    }
    setChosenLogo(null);
    setErrorMessage(undefined);
    onFileChange(null);
    onRemove();
  }

  const previewUrl = chosenLogo?.previewUrl ?? savedLogoUrl;
  return (
    <div className="flex flex-col gap-4">
      <FormField
        ref={inputRef}
        type="file"
        label={copy.chooseLabel}
        hint={copy.hint}
        accept={CHURCH_LOGO_ACCEPT}
        error={errorMessage}
        onChange={chooseFile}
        className="py-2"
      />
      {previewUrl === null ? (
        <p className="text-sm text-muted-foreground">{copy.none}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <Image
            src={previewUrl}
            alt={copy.previewAlt}
            width={CHURCH_LOGO_SIZE_PIXELS}
            height={CHURCH_LOGO_SIZE_PIXELS}
            unoptimized
            className="size-24 rounded-md border border-border bg-sidebar object-contain p-2"
          />
          <Button type="button" variant="outline" onClick={removeLogo}>
            {copy.remove}
          </Button>
        </div>
      )}
    </div>
  );
}
