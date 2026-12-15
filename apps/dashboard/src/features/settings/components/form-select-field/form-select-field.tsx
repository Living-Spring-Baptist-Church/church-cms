"use client";

import { Controller, type Control, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { SelectField, type SelectFieldProps } from "@lbc/ui";

import { toSelectValue } from "@helpers/forms.utils";

export type FormSelectFieldProps<TFieldValues extends FieldValues, TTransformedValues> = Omit<
  SelectFieldProps,
  "name" | "value" | "defaultValue" | "onChange" | "onBlur" | "error" | "ref"
> & {
  /** The form the field belongs to, from useForm. */
  control: Control<TFieldValues, unknown, TTransformedValues>;
  /** The form field holding the chosen value: empty, null or undefined while none is chosen. */
  name: FieldPathByValue<TFieldValues, string | null>;
};

/** A SelectField wired to a React Hook Form field: value, change, blur, focus on error and the error text. */
export function FormSelectField<TFieldValues extends FieldValues, TTransformedValues>({
  control,
  name,
  ...selectProps
}: FormSelectFieldProps<TFieldValues, TTransformedValues>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SelectField
          {...selectProps}
          error={fieldState.error?.message}
          name={field.name}
          value={toSelectValue(field.value)}
          onChange={field.onChange}
          onBlur={field.onBlur}
          ref={field.ref}
        />
      )}
    />
  );
}
