"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { Alert, Button, FormField } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import type { AppErrorView } from "@core/errors/app-error";
import { acceptInviteSchema, type AcceptInviteInput } from "@core/schemas/auth.schema";

type AcceptInviteFormProps = {
  /** The token hash from the invite link. It is only exchanged when the form is submitted. */
  tokenHash: string;
  /** Resolves only on failure: success redirects to the login page. */
  acceptInvite: (input: AcceptInviteInput) => Promise<{ ok: false; error: AppErrorView }>;
};

/** The invitee chooses their password. Checked against the password policy before anything is sent. */
export function AcceptInviteForm({ tokenHash, acceptInvite }: AcceptInviteFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AcceptInviteInput>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { tokenHash, password: "", confirmPassword: "" },
  });

  const submit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const failure = await acceptInvite(values);
      startTransition(() => {
        setServerError(failure.error.message);
      });
    });
  });

  // POST keeps the password out of the URL if the form is submitted before hydration.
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
        label={AUTH_COPY.acceptInvite.passwordLabel}
        type="password"
        autoComplete="new-password"
        hint={AUTH_COPY.acceptInvite.passwordHint}
        error={errors.password?.message}
        {...register("password")}
      />
      <FormField
        label={AUTH_COPY.acceptInvite.confirmLabel}
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <div aria-live="assertive">
        {serverError ? <Alert variant="destructive">{serverError}</Alert> : null}
      </div>
      <Button type="submit" disabled={isPending} aria-busy={isPending}>
        {isPending ? AUTH_COPY.acceptInvite.submitting : AUTH_COPY.acceptInvite.submit}
      </Button>
    </form>
  );
}
