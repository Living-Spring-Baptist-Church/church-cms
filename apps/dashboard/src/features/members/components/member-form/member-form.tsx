"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";

import { Alert, Button, CheckboxField } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  memberFormSchema,
  type MemberFormInput,
  type MemberFormValues,
} from "@core/schemas/members.schema";
import type { MemberFormActions, MemberFormOptions } from "@core/types/members.types";
import { MemberChurchFields } from "@features/members/components/member-church-fields/member-church-fields";
import { MemberContactFields } from "@features/members/components/member-contact-fields/member-contact-fields";
import { MemberDuplicateWarning } from "@features/members/components/member-duplicate-warning/member-duplicate-warning";
import { MemberFormSection } from "@features/members/components/member-form-section/member-form-section";
import { MemberPersonFields } from "@features/members/components/member-person-fields/member-person-fields";

import { useMemberFormSubmit } from "./use-member-form-submit";

type MemberFormProps = {
  /** Null for a new member. */
  memberId: string | null;
  defaultValues: MemberFormInput;
  options: MemberFormOptions;
  actions: MemberFormActions;
  /** Where Cancel goes: the list for a new member, the profile when editing. */
  cancelHref: string;
};

function submitLabel(isPending: boolean, hasDuplicates: boolean): string {
  if (isPending) {
    return MEMBERS_COPY.form.submitting;
  }
  return hasDuplicates ? MEMBERS_COPY.form.saveAnyway : MEMBERS_COPY.form.submit;
}

/** MEM-01: adds or edits a member. Consent is asked for on every save, as the database requires. */
export function MemberForm({
  memberId,
  defaultValues,
  options,
  actions,
  cancelHref,
}: MemberFormProps) {
  const form = useForm<MemberFormInput, unknown, MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues,
  });
  const { submitValues, isPending, errorMessage, duplicates } = useMemberFormSubmit({
    initialMemberId: memberId,
    actions,
  });
  const submit = form.handleSubmit(submitValues);
  const { form: copy } = MEMBERS_COPY;

  return (
    <form
      method="post"
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
      className="flex flex-col gap-6"
    >
      <MemberPersonFields form={form} />
      <MemberContactFields form={form} households={options.households} />
      <MemberChurchFields form={form} options={options} />
      <MemberFormSection legend={copy.sections.consent}>
        <div className="sm:col-span-2">
          <CheckboxField
            label={copy.consent}
            hint={copy.consentHint}
            error={form.formState.errors.consentGiven?.message}
            {...form.register("consentGiven")}
          />
        </div>
      </MemberFormSection>
      <div aria-live="polite" className="flex flex-col gap-3">
        {duplicates === null ? null : <MemberDuplicateWarning duplicates={duplicates} />}
        {errorMessage === null ? null : <Alert variant="destructive">{errorMessage}</Alert>}
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button asChild variant="outline">
          <Link href={cancelHref}>{copy.cancel}</Link>
        </Button>
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {submitLabel(isPending, duplicates !== null)}
        </Button>
      </div>
    </form>
  );
}
