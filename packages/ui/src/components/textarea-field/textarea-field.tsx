import { useId, type ComponentProps } from "react";

import { describeField, FieldHelp } from "#components/form-field/field-help";
import { Label } from "#primitives/label/label";
import { Textarea } from "#primitives/textarea/textarea";

export type TextareaFieldProps = Omit<ComponentProps<typeof Textarea>, "id"> & {
  label: string;
  /** Help shown under the field and linked to it for screen readers. */
  hint?: string;
  /** Validation message shown next to the field. An empty value hides it. */
  error?: string | undefined;
  id?: string;
};

/** A labelled multi-line field with optional hint and inline error, wired like FormField. */
export function TextareaField({ label, hint, error, id, ...textareaProps }: TextareaFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const ids = describeField(fieldId, hint, error);

  return (
    <div data-slot="textarea-field" className="flex flex-col gap-2">
      <Label htmlFor={fieldId}>{label}</Label>
      <Textarea
        id={fieldId}
        aria-invalid={ids.hasError}
        aria-describedby={ids.describedBy}
        {...textareaProps}
      />
      <FieldHelp ids={ids} hint={hint} error={error} />
    </div>
  );
}
