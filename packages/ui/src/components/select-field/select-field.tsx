"use client";

import { Root } from "@radix-ui/react-select";
import { useEffect, useId, useState, type Ref } from "react";

import { describeField, FieldHelp } from "#components/form-field/field-help";
import { cn } from "#helpers/cn.utils";
import { readRootLengthInPixels } from "#helpers/css.utils";
import { Label } from "#primitives/label/label";
import { SelectContent } from "#primitives/select/select-content";
import { SelectItem } from "#primitives/select/select-item";
import { SelectTrigger } from "#primitives/select/select-trigger";

export type SelectOption = {
  readonly value: string;
  readonly label: string;
};

/**
 * What onChange receives: the target of a native change event. Handlers that read
 * `event.target.value` and React Hook Form's `field.onChange` both accept it unchanged.
 */
export type SelectFieldChangeEvent = {
  readonly target: { readonly name: string; readonly value: string };
};

export type SelectFieldProps = {
  label: string;
  options: readonly SelectOption[];
  /** First, empty choice such as "Choose a role" or "All statuses". Choosing it gives an empty string. */
  placeholder?: string;
  hint?: string;
  /** Validation message shown next to the field. An empty value hides it. */
  error?: string | undefined;
  id?: string;
  /** "inline" puts the label beside a narrow select, for a small control in a toolbar or footer. */
  layout?: "stacked" | "inline";
  /** Submitted with the form, through a hidden native select, like a native select's name. */
  name?: string;
  /**
   * The chosen value when the caller controls it. An empty string means the placeholder. Left
   * undefined, the field keeps its own choice, starting from defaultValue.
   */
  value?: string | undefined;
  defaultValue?: string;
  onChange?: (event: SelectFieldChangeEvent) => void;
  /** Called when focus leaves the field, so a form library can mark it touched. */
  onBlur?: () => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /** Reaches the field's button, so a form library can focus it on an error. */
  ref?: Ref<HTMLButtonElement>;
};

const LAYOUT_CLASS_NAMES = {
  stacked: "flex flex-col gap-2",
  inline: "flex flex-wrap items-center gap-2",
} as const;

// The empty choice stands for the placeholder; Radix shows the placeholder text while it is chosen.
const PLACEHOLDER_VALUE = "";

/** Like a native select, an uncontrolled field without a placeholder starts on its first option. */
function initialValue(props: SelectFieldProps): string {
  if (props.defaultValue !== undefined) {
    return props.defaultValue;
  }
  return props.placeholder === undefined
    ? (props.options[0]?.value ?? PLACEHOLDER_VALUE)
    : PLACEHOLDER_VALUE;
}

// Room to keep free at the bottom of the screen (the phone tab bar), set by the app's CSS.
const BOTTOM_CLEARANCE_PROPERTY = "--select-bottom-clearance";

/**
 * Whether the list is open. It closes on browser Back or Forward, since the page it belonged to
 * changed, and each time it opens it measures the room to keep clear at the bottom of the screen.
 */
function useDropdownOpenState() {
  const [isOpen, setIsOpen] = useState(false);
  const [bottomClearance, setBottomClearance] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const close = () => {
      setIsOpen(false);
    };
    window.addEventListener("popstate", close);
    return () => {
      window.removeEventListener("popstate", close);
    };
  }, [isOpen]);

  function changeOpen(shouldOpen: boolean) {
    if (shouldOpen) {
      setBottomClearance(readRootLengthInPixels(BOTTOM_CLEARANCE_PROPERTY));
    }
    setIsOpen(shouldOpen);
  }

  return { isOpen, bottomClearance, changeOpen };
}

/**
 * The text the closed field shows, worked out here rather than by Radix, so the server HTML already
 * has it and the field never changes width on hydration. A value with no matching option shows the
 * placeholder rather than a blank box.
 */
function describeChoice(options: readonly SelectOption[], shownValue: string, placeholder = "") {
  return options.find((option) => option.value === shownValue)?.label ?? placeholder;
}

/**
 * A labelled dropdown with optional hint and inline error. Built on Radix Select, so it is usable by
 * keyboard (arrows, type-ahead, Enter, Escape) and screen readers, and styled to match the text fields.
 */
export function SelectField(props: SelectFieldProps) {
  const { label, options, placeholder, hint, error, id, className, layout = "stacked" } = props;
  const { name, value, onChange, onBlur, disabled, required, ref } = props;
  const [ownValue, setOwnValue] = useState(() => initialValue(props));
  const shownValue = value ?? ownValue;
  const { isOpen, bottomClearance, changeOpen } = useDropdownOpenState();
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const labelId = `${fieldId}-label`;
  const ids = describeField(fieldId, hint, error);

  return (
    <div data-slot="select-field" className={LAYOUT_CLASS_NAMES[layout]}>
      <Label id={labelId} htmlFor={fieldId}>
        {label}
      </Label>
      {/* Always controlled, so Radix never sees the field switch modes when a caller drops its value. */}
      <Root
        name={name}
        value={shownValue}
        open={isOpen}
        onOpenChange={changeOpen}
        disabled={disabled}
        required={required}
        onValueChange={(chosenValue) => {
          if (value === undefined) {
            setOwnValue(chosenValue);
          }
          onChange?.({ target: { name: name ?? "", value: chosenValue } });
        }}
      >
        <SelectTrigger
          ref={ref}
          id={fieldId}
          placeholder={placeholder}
          choiceLabel={describeChoice(options, shownValue, placeholder)}
          onBlur={onBlur}
          aria-labelledby={labelId}
          aria-invalid={ids.hasError}
          aria-describedby={ids.describedBy}
          className={cn(layout === "inline" ? "w-auto" : "w-full", className)}
        />
        <SelectContent aria-labelledby={labelId} collisionPadding={{ bottom: bottomClearance }}>
          {placeholder === undefined ? null : (
            <SelectItem value={PLACEHOLDER_VALUE} label={placeholder} />
          )}
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} label={option.label} />
          ))}
        </SelectContent>
      </Root>
      <FieldHelp ids={ids} hint={hint} error={error} />
    </div>
  );
}
