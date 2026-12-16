"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { CheckboxField, FormField, showToast } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { HOW_HEARD_MAX_LENGTH } from "@core/data/visitors.data";
import {
  createVisitorSchema,
  type CreateVisitorInput,
  type CreateVisitorValues,
} from "@core/schemas/visitors.schema";
import type { CreateVisitorAction } from "@core/types/visitors.types";
import { FormActionFooter } from "@features/visitors/components/form-action-footer/form-action-footer";
import { fullNameOf } from "@helpers/member-profile.utils";
import { buildMemberProfileHref } from "@helpers/members.utils";
import { useFormAction } from "@helpers/use-form-action";

type NewVisitorFormProps = {
  createVisitor: CreateVisitorAction;
};

// Consent is never ticked in advance: the person is asked each time.
const EMPTY_VISITOR: CreateVisitorInput = {
  firstName: "",
  lastName: "",
  phone: "",
  firstVisitOn: "",
  howHeard: "",
  consentGiven: false,
};

/** MEM-02: the quick visitor form. On success it announces the visitor and opens their profile. */
export function NewVisitorForm({ createVisitor }: NewVisitorFormProps) {
  const copy = VISITORS_COPY.newVisitor;
  const router = useRouter();
  const { errorMessage, isPending, runAction } = useFormAction();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateVisitorInput, unknown, CreateVisitorValues>({
    resolver: zodResolver(createVisitorSchema),
    defaultValues: EMPTY_VISITOR,
  });

  const submit = handleSubmit((visitor) => {
    runAction(
      () => createVisitor(visitor),
      (memberId) => {
        showToast(copy.registered(fullNameOf(visitor)));
        router.push(buildMemberProfileHref(memberId));
      },
    );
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
        label={copy.firstName}
        autoComplete="off"
        error={errors.firstName?.message}
        {...register("firstName")}
      />
      <FormField
        label={copy.lastName}
        autoComplete="off"
        error={errors.lastName?.message}
        {...register("lastName")}
      />
      <FormField
        label={copy.phone}
        hint={copy.phoneHint}
        type="tel"
        inputMode="tel"
        autoComplete="off"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <FormField
        label={copy.firstVisitOn}
        hint={copy.firstVisitOnHint}
        type="date"
        error={errors.firstVisitOn?.message}
        {...register("firstVisitOn")}
      />
      <FormField
        label={copy.howHeard}
        hint={copy.howHeardHint}
        maxLength={HOW_HEARD_MAX_LENGTH}
        autoComplete="off"
        error={errors.howHeard?.message}
        {...register("howHeard")}
      />
      <CheckboxField
        label={copy.consent}
        error={errors.consentGiven?.message}
        {...register("consentGiven")}
      />
      <FormActionFooter
        errorMessage={errorMessage}
        isPending={isPending}
        submitLabel={copy.submit}
        pendingLabel={copy.submitting}
      />
    </form>
  );
}
