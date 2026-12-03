import type { ComponentProps } from "react";

import { SelectField } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import { toDepartmentOptions } from "@core/data/staff.data";
import type { DepartmentOption } from "@core/types/staff.types";

type DepartmentSelectProps = Omit<
  ComponentProps<typeof SelectField>,
  "label" | "options" | "placeholder" | "hint"
> & {
  departments: readonly DepartmentOption[];
};

/** The department a department head leads. Says so plainly when no department exists yet. */
export function DepartmentSelect({ departments, ...selectProps }: DepartmentSelectProps) {
  const hint = departments.length === 0 ? STAFF_COPY.noDepartments : STAFF_COPY.departmentHint;
  return (
    <SelectField
      label={STAFF_COPY.departmentLabel}
      placeholder={STAFF_COPY.departmentPlaceholder}
      options={toDepartmentOptions(departments)}
      hint={hint}
      {...selectProps}
    />
  );
}
