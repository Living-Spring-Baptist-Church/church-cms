import { useId, type ComponentProps, type ReactNode } from "react";

import { cn } from "#helpers/cn.utils";
import { Icon, type IconName } from "#icons/icon";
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
  /** A decorative icon inside the input, before the text, such as a magnifier on a search box. */
  startIcon?: IconName;
  /** A control joined to the input's right edge, such as a submit button. Its left corners are squared. */
  endAddon?: ReactNode;
};

/** A labelled input with optional hint and inline error, wired together for assistive technology. */
export function FormField({
  label,
  hint,
  error,
  id,
  className,
  startIcon,
  endAddon,
  ...inputProps
}: FormFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const ids = describeField(fieldId, hint, error);
  const hasEndAddon = endAddon !== undefined && endAddon !== null;

  return (
    <div data-slot="form-field" className="flex flex-col gap-2">
      <Label htmlFor={fieldId}>{label}</Label>
      <div className="flex">
        <div className="relative min-w-0 flex-1">
          {startIcon === undefined ? null : (
            <Icon
              name={startIcon}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
          )}
          <Input
            id={fieldId}
            aria-invalid={ids.hasError}
            aria-describedby={ids.describedBy}
            className={cn(
              startIcon !== undefined && "pl-10",
              hasEndAddon && "rounded-r-none",
              className,
            )}
            {...inputProps}
          />
        </div>
        {hasEndAddon ? <div className="flex *:rounded-l-none">{endAddon}</div> : null}
      </div>
      <FieldHelp ids={ids} hint={hint} error={error} />
    </div>
  );
}
