import { useId, type ComponentProps } from "react";

import { describeField, FieldHelp } from "#components/form-field/field-help";
import { cn } from "#helpers/cn.utils";
import { Label } from "#primitives/label/label";

export type SelectOption = {
  readonly value: string;
  readonly label: string;
};

export type SelectFieldProps = Omit<ComponentProps<"select">, "id" | "children"> & {
  label: string;
  options: readonly SelectOption[];
  /** First, empty choice such as "Choose a role". Submits an empty string. */
  placeholder?: string;
  hint?: string;
  /** Validation message shown next to the field. An empty value hides it. */
  error?: string | undefined;
  id?: string;
  /** "inline" puts the label beside a narrow select, for a small control in a toolbar or footer. */
  layout?: "stacked" | "inline";
};

const LAYOUT_CLASS_NAMES = {
  stacked: "flex flex-col gap-2",
  inline: "flex flex-wrap items-center gap-2",
} as const;

/** A labelled native select with optional hint and inline error. Native, so it works well on phones. */
export function SelectField({
  label,
  options,
  placeholder,
  hint,
  error,
  id,
  className,
  layout = "stacked",
  ...selectProps
}: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const ids = describeField(fieldId, hint, error);

  return (
    <div data-slot="select-field" className={LAYOUT_CLASS_NAMES[layout]}>
      <Label htmlFor={fieldId}>{label}</Label>
      <select
        id={fieldId}
        aria-invalid={ids.hasError}
        aria-describedby={ids.describedBy}
        className={cn(
          layout === "inline" ? "w-auto" : "w-full",
          "flex h-11 min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm",
          className,
        )}
        {...selectProps}
      >
        {placeholder === undefined ? null : <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldHelp ids={ids} hint={hint} error={error} />
    </div>
  );
}
