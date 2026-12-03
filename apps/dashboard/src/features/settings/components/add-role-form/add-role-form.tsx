"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Alert, Button, SelectField } from "@lbc/ui";

import { DEPARTMENT_SCOPED_ROLE, type StaffRoleName } from "@core/auth/roles";
import { STAFF_COPY } from "@core/copy/staff.copy";
import { toRoleOptions } from "@core/data/staff.data";
import {
  staffRoleChangeSchema,
  type StaffRoleChangeInput,
  type StaffRoleChangeValues,
} from "@core/schemas/staff.schema";
import type { DepartmentOption, StaffRoleActions } from "@core/types/staff.types";
import { DepartmentSelect } from "@features/settings/components/department-select/department-select";

type AddRoleFormProps = {
  staffId: string;
  availableRoles: readonly StaffRoleName[];
  departments: readonly DepartmentOption[];
  grantRole: StaffRoleActions["grantRole"];
};

type FormOutcome = { readonly isSuccess: boolean; readonly message: string };

/** Adds one role to a staff member; department head also needs the department they lead. */
export function AddRoleForm({ staffId, availableRoles, departments, grantRole }: AddRoleFormProps) {
  const [outcome, setOutcome] = useState<FormOutcome | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<StaffRoleChangeInput, unknown, StaffRoleChangeValues>({
    resolver: zodResolver(staffRoleChangeSchema),
    defaultValues: { staffId, departmentId: "" },
  });
  const isDepartmentRole = useWatch({ control, name: "role" }) === DEPARTMENT_SCOPED_ROLE;

  const submit = handleSubmit((change) => {
    setOutcome(null);
    startTransition(async () => {
      const result = await grantRole(change);
      startTransition(() => {
        if (result.ok) {
          reset();
          setOutcome({ isSuccess: true, message: STAFF_COPY.addRole.added });
          return;
        }
        setOutcome({ isSuccess: false, message: result.error.message });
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
      <SelectField
        label={STAFF_COPY.addRole.roleLabel}
        placeholder={STAFF_COPY.addRole.rolePlaceholder}
        options={toRoleOptions(availableRoles)}
        error={errors.role?.message}
        {...register("role")}
      />
      {isDepartmentRole ? (
        <DepartmentSelect
          departments={departments}
          error={errors.departmentId?.message}
          {...register("departmentId")}
        />
      ) : null}
      <div aria-live="polite">
        {outcome ? (
          <Alert variant={outcome.isSuccess ? "success" : "destructive"}>{outcome.message}</Alert>
        ) : null}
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
