import { useId, type ComponentProps } from "react";

import { describeField, FieldHelp } from "#components/form-field/field-help";

export type CheckboxFieldProps = Omit<ComponentProps<"input">, "id" | "type"> & {
  label: string;
  /** Help shown under the box and linked to it for screen readers. */
  hint?: string;
  /** Validation message shown under the box. An empty value hides it. */
  error?: string | undefined;
  id?: string;
};

/** One labelled checkbox with optional hint and inline error. The whole 44px tall label is the tap target. */
export function CheckboxField({ label, hint, error, id, ...checkboxProps }: CheckboxFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const ids = describeField(fieldId, hint, error);

  return (
    <div data-slot="checkbox-field" className="flex flex-col gap-1">
      <label
        htmlFor={fieldId}
        className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground"
      >
        <input
          id={fieldId}
          type="checkbox"
          aria-invalid={ids.hasError}
          aria-describedby={ids.describedBy}
          className="size-5 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          {...checkboxProps}
        />
        {label}
      </label>
      <FieldHelp ids={ids} hint={hint} error={error} />
    </div>
  );
}
