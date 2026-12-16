"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Alert, Button, showToast } from "@lbc/ui";

import { DEPARTMENT_SCOPED_ROLE, type StaffRoleName } from "@core/auth/roles";
import { AUTH_COPY } from "@core/copy/auth.copy";
import { STAFF_COPY } from "@core/copy/staff.copy";
import { toRoleOptions } from "@core/data/staff.data";
import {
  staffRoleChangeSchema,
  type StaffRoleChangeInput,
  type StaffRoleChangeValues,
} from "@core/schemas/staff.schema";
import type { DepartmentOption, StaffRoleActions } from "@core/types/staff.types";
import { DepartmentSelect } from "@features/settings/components/department-select/department-select";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";

type AddRoleFormProps = {
  staffId: string;
  availableRoles: readonly StaffRoleName[];
  departments: readonly DepartmentOption[];
  grantRole: StaffRoleActions["grantRole"];
};

/** Adds one role to a staff member; department head also needs the department they lead. */
export function AddRoleForm({ staffId, availableRoles, departments, grantRole }: AddRoleFormProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { handleSubmit, control, reset } = useForm<
    StaffRoleChangeInput,
    unknown,
    StaffRoleChangeValues
  >({
    resolver: zodResolver(staffRoleChangeSchema),
    defaultValues: { staffId, departmentId: "" },
  });
  const isDepartmentRole = useWatch({ control, name: "role" }) === DEPARTMENT_SCOPED_ROLE;

  const submit = handleSubmit((change) => {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await grantRole(change);
      startTransition(() => {
        if (result.ok) {
          reset();
          showToast(STAFF_COPY.addRole.added(AUTH_COPY.roleLabels[change.role]));
          return;
        }
        setErrorMessage(result.error.message);
      });
    });
  });

  return (
    <form
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
      className="flex flex-col gap-3"
    >
      <FormSelectField
        control={control}
        name="role"
        label={STAFF_COPY.addRole.roleLabel}
        placeholder={STAFF_COPY.addRole.rolePlaceholder}
        options={toRoleOptions(availableRoles)}
      />
      {isDepartmentRole ? (
        <DepartmentSelect departments={departments} control={control} name="departmentId" />
      ) : null}
      <div aria-live="polite">
        {errorMessage === null ? null : <Alert variant="destructive">{errorMessage}</Alert>}
      </div>
      <Button
        type="submit"
        variant="secondary"
        disabled={isPending}
        aria-busy={isPending}
        className="self-start"
      >
        {isPending ? STAFF_COPY.addRole.submitting : STAFF_COPY.addRole.submit}
      </Button>
    </form>
  );
}
