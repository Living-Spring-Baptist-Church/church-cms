import type { FieldValues } from "react-hook-form";

import { STAFF_COPY } from "@core/copy/staff.copy";
import { toDepartmentOptions } from "@core/data/staff.data";
import type { DepartmentOption } from "@core/types/staff.types";
import {
  FormSelectField,
  type FormSelectFieldProps,
} from "@features/settings/components/form-select-field/form-select-field";

type DepartmentSelectProps<TFieldValues extends FieldValues, TTransformedValues> = Pick<
  FormSelectFieldProps<TFieldValues, TTransformedValues>,
  "control" | "name"
> & {
  departments: readonly DepartmentOption[];
};

/** The department a department head leads. Says so plainly when no department exists yet. */
export function DepartmentSelect<TFieldValues extends FieldValues, TTransformedValues>({
  departments,
  control,
  name,
}: DepartmentSelectProps<TFieldValues, TTransformedValues>) {
  const hint = departments.length === 0 ? STAFF_COPY.noDepartments : STAFF_COPY.departmentHint;
  return (
    <FormSelectField
      control={control}
      name={name}
      label={STAFF_COPY.departmentLabel}
      placeholder={STAFF_COPY.departmentPlaceholder}
      options={toDepartmentOptions(departments)}
      hint={hint}
    />
  );
}
