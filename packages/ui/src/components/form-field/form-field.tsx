import { useId, type ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";
import { Input } from "#primitives/input/input";
import { Label } from "#primitives/label/label";

import { describeField, FieldHelp } from "./field-help";

export type FormFieldProps = Omit<ComponentProps<typeof Input>, "id"> & {
  label: string;
  /** Help shown under the field and linked to it for screen readers. */
  hint?: string;
  /** Validation message shown next to the field. An empty value hides it. */
  error?: string | undefined;
  id?: string;
};

/** A labelled input with optional hint and inline error, wired together for assistive technology. */
export function FormField({ label, hint, error, id, className, ...inputProps }: FormFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const ids = describeField(fieldId, hint, error);

  return (
    <div data-slot="form-field" className="flex flex-col gap-2">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input
        id={fieldId}
        aria-invalid={ids.hasError}
        aria-describedby={ids.describedBy}
        className={cn(className)}
        {...inputProps}
      />
      <FieldHelp ids={ids} hint={hint} error={error} />
    </div>
  );
}
