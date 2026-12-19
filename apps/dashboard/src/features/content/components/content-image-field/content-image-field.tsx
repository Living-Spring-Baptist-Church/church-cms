"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { Button, FormField } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import {
  CONTENT_IMAGE_ACCEPT,
  CONTENT_IMAGE_PREVIEW_HEIGHT,
  CONTENT_IMAGE_PREVIEW_WIDTH,
} from "@core/data/content.data";
import { contentImageFileSchema } from "@core/schemas/content.schema";

type ContentImageFieldProps = {
  savedImageUrl: string | null;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
};

const imageCopy = CONTENT_COPY.editor.image;

/** Optional content image picker with client-side type/size validation and live preview. */
export function ContentImageField({
  savedImageUrl,
  onFileChange,
  onRemove,
}: ContentImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (selectedUrl !== null) {
        URL.revokeObjectURL(selectedUrl);
      }
    };
  }, [selectedUrl]);

  function handleSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.item(0) ?? null;
    if (file === null) {
      return;
    }
    const parsed = contentImageFileSchema.safeParse(file);
    if (!parsed.success) {
      event.target.value = "";
      setValidationError(parsed.error.issues[0]?.message);
      return;
    }
    setValidationError(undefined);
    setSelectedUrl(URL.createObjectURL(file));
    onFileChange(file);
  }

  function handleRemove() {
    if (inputRef.current !== null) {
      inputRef.current.value = "";
    }
    setSelectedUrl(null);
    setValidationError(undefined);
    onFileChange(null);
    onRemove();
  }

  const displayedUrl = selectedUrl ?? savedImageUrl;
  return (
    <div className="flex flex-col gap-3">
      <FormField
        ref={inputRef}
        type="file"
        name="contentImageUpload"
        label={imageCopy.chooseLabel}
        hint={imageCopy.hint}
        accept={CONTENT_IMAGE_ACCEPT}
        error={validationError}
        onChange={handleSelection}
        className="py-2"
      />
      {displayedUrl === null ? (
        <p className="text-sm text-muted-foreground">{imageCopy.none}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <Image
            src={displayedUrl}
            alt={imageCopy.previewAlt}
            width={CONTENT_IMAGE_PREVIEW_WIDTH}
            height={CONTENT_IMAGE_PREVIEW_HEIGHT}
            unoptimized
            className="h-36 w-auto rounded-md border border-border object-cover"
          />
          <Button type="button" variant="outline" onClick={handleRemove}>
            {imageCopy.remove}
          </Button>
        </div>
      )}
    </div>
  );
}
