"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Alert, Button, CheckboxGroupField, FormField } from "@lbc/ui";

import { DEPARTMENT_SCOPED_ROLE, STAFF_ROLES } from "@core/auth/roles";
import { STAFF_COPY } from "@core/copy/staff.copy";
import { toRoleOptions } from "@core/data/staff.data";
import type { ActionResult } from "@core/errors/app-error";
import {
  inviteStaffSchema,
  type InviteStaffInput,
  type InviteStaffValues,
} from "@core/schemas/staff.schema";
import type { DepartmentOption } from "@core/types/staff.types";
import { DepartmentSelect } from "@features/settings/components/department-select/department-select";

type InviteStaffFormProps = {
  departments: readonly DepartmentOption[];
  inviteStaff: (input: InviteStaffInput) => Promise<ActionResult>;
};

type FormOutcome = { readonly isSuccess: boolean; readonly message: string };

const ROLE_OPTIONS = toRoleOptions(STAFF_ROLES);
const EMPTY_INVITE: InviteStaffInput = { email: "", fullName: "", roles: [], departmentId: "" };

/** SET-02: invites a person by email with their roles. Supabase Auth sends the invite email. */
export function InviteStaffForm({ departments, inviteStaff }: InviteStaffFormProps) {
  const [outcome, setOutcome] = useState<FormOutcome | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<InviteStaffInput, unknown, InviteStaffValues>({
    resolver: zodResolver(inviteStaffSchema),
    defaultValues: EMPTY_INVITE,
  });
  const isDepartmentRoleChosen = useWatch({ control, name: "roles" }).includes(
    DEPARTMENT_SCOPED_ROLE,
  );

  const submit = handleSubmit((invite) => {
    setOutcome(null);
    startTransition(async () => {
      const result = await inviteStaff(invite);
      startTransition(() => {
        if (result.ok) {
          reset(EMPTY_INVITE);
          setOutcome({ isSuccess: true, message: STAFF_COPY.invite.sent(invite.email) });
          return;
        }
        setOutcome({ isSuccess: false, message: result.error.message });
      });
    });
  });

  return (
    <form
      method="post"
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormField
        label={STAFF_COPY.invite.emailLabel}
        type="email"
        autoComplete="off"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        error={errors.email?.message}
        {...register("email")}
      />
      <FormField
        label={STAFF_COPY.invite.fullNameLabel}
        autoComplete="off"
        error={errors.fullName?.message}
        {...register("fullName")}
      />
      <CheckboxGroupField
        legend={STAFF_COPY.invite.rolesLegend}
        options={ROLE_OPTIONS}
        error={errors.roles?.message}
        {...register("roles")}
      />
      {isDepartmentRoleChosen ? (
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
      <Button type="submit" disabled={isPending} aria-busy={isPending} className="self-start">
        {isPending ? STAFF_COPY.invite.submitting : STAFF_COPY.invite.submit}
      </Button>
    </form>
  );
}
