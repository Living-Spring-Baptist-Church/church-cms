"use client";

import { CheckboxField, FormField, type SelectOption } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_GENDER_OPTIONS, MEMBER_MARITAL_STATUS_OPTIONS } from "@core/data/members.data";
import type { MemberFormApi } from "@core/types/members.types";
import { MemberFormSection } from "@features/members/components/member-form-section/member-form-section";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";
import { withUnlistedChoice } from "@helpers/members.utils";

type MemberPersonFieldsProps = {
  form: MemberFormApi;
};

/** Gender and marital status are free text; a stored answer outside the usual ones stays on offer. */
function withStoredAnswer(
  choices: readonly SelectOption[],
  stored: string | null | undefined,
): readonly SelectOption[] {
  return withUnlistedChoice(choices, stored ?? null, stored ?? "");
}

/** Names, date of birth (or a confirmed adult), gender and marital status. */
export function MemberPersonFields({ form }: MemberPersonFieldsProps) {
  const { register, control, formState } = form;
  const { errors, defaultValues } = formState;
  const { fields, form: copy } = MEMBERS_COPY;
  return (
    <MemberFormSection legend={copy.sections.person}>
      <FormField
        label={fields.firstName}
        autoComplete="off"
        error={errors.firstName?.message}
        {...register("firstName")}
      />
      <FormField
        label={fields.lastName}
        autoComplete="off"
        error={errors.lastName?.message}
        {...register("lastName")}
      />
      <FormField
        label={fields.dateOfBirth}
        type="date"
        error={errors.dateOfBirth?.message}
        {...register("dateOfBirth")}
      />
      <CheckboxField
        label={copy.adultConfirmed}
        hint={copy.adultConfirmedHint}
        {...register("adultConfirmed")}
      />
      <FormSelectField
        control={control}
        name="gender"
        label={fields.gender}
        placeholder={copy.notRecordedChoice}
        options={withStoredAnswer(MEMBER_GENDER_OPTIONS, defaultValues?.gender)}
      />
      <FormSelectField
        control={control}
        name="maritalStatus"
        label={fields.maritalStatus}
        placeholder={copy.notRecordedChoice}
        options={withStoredAnswer(MEMBER_MARITAL_STATUS_OPTIONS, defaultValues?.maritalStatus)}
      />
    </MemberFormSection>
  );
}
