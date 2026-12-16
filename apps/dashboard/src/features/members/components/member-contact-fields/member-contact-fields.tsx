"use client";

import { CheckboxField, FormField } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { toHouseholdOptions } from "@core/data/members.data";
import type { HouseholdOption, MemberFormApi } from "@core/types/members.types";
import { MemberFormSection } from "@features/members/components/member-form-section/member-form-section";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";
import { withUnlistedChoice } from "@helpers/members.utils";

type MemberContactFieldsProps = {
  form: MemberFormApi;
  households: readonly HouseholdOption[];
};

/** Phone, email, the household (which holds the address) and the SMS opt-out. */
export function MemberContactFields({ form, households }: MemberContactFieldsProps) {
  const { register, control, formState } = form;
  const { errors, defaultValues } = formState;
  const { fields, form: copy } = MEMBERS_COPY;
  const householdOptions = withUnlistedChoice(
    toHouseholdOptions(households),
    defaultValues?.householdId ?? null,
    copy.unlistedHousehold,
  );
  return (
    <MemberFormSection legend={copy.sections.contact}>
      <FormField
        label={fields.phone}
        type="tel"
        inputMode="tel"
        autoComplete="off"
        hint={copy.phoneHint}
        error={errors.phone?.message}
        {...register("phone")}
      />
      <FormField
        label={fields.email}
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        error={errors.email?.message}
        {...register("email")}
      />
      <FormSelectField
        control={control}
        name="householdId"
        label={fields.household}
        placeholder={copy.householdPlaceholder}
        hint={copy.householdHint}
        options={householdOptions}
      />
      <CheckboxField label={copy.smsOptOut} {...register("smsOptOut")} />
    </MemberFormSection>
  );
}
