import { useId, type ComponentProps } from "react";

import { describeField, FieldHelp } from "#components/form-field/field-help";
import type { SelectOption } from "#components/select-field/select-field";

export type CheckboxGroupFieldProps = Omit<ComponentProps<"input">, "id" | "type" | "value"> & {
  legend: string;
  options: readonly SelectOption[];
  hint?: string;
  /** Validation message for the whole group. An empty value hides it. */
  error?: string | undefined;
};

/**
 * A fieldset of checkboxes that share one name, so a form library reads the checked values as a
 * list. Each box has a 44px tall label to tap.
 */
export function CheckboxGroupField({
  legend,
  options,
  hint,
  error,
  ...checkboxProps
}: CheckboxGroupFieldProps) {
  const groupId = useId();
  const ids = describeField(groupId, hint, error);

  return (
    <fieldset
      data-slot="checkbox-group-field"
      aria-describedby={ids.describedBy}
      aria-invalid={ids.hasError}
      className="flex flex-col gap-2"
    >
      <legend className="mb-2 text-sm leading-none font-medium text-foreground">{legend}</legend>
      <ul className="grid gap-x-4 sm:grid-cols-2">
        {options.map((option) => {
          const checkboxId = `${groupId}-${option.value}`;
          return (
            <li key={option.value}>
              <label
                htmlFor={checkboxId}
                className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground"
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  value={option.value}
                  className="size-5 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  {...checkboxProps}
                />
                {option.label}
              </label>
            </li>
          );
        })}
      </ul>
      <FieldHelp ids={ids} hint={hint} error={error} />
    </fieldset>
  );
}
