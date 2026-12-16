"use client";

import { CheckboxGroupField, EmptyState, FormField } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import { MEMBER_STATUS_OPTIONS, toAreaOptions } from "@core/data/members.data";
import { toDepartmentOptions } from "@core/data/staff.data";
import type { MemberFormApi, MemberFormOptions } from "@core/types/members.types";
import { MemberFormSection } from "@features/members/components/member-form-section/member-form-section";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";
import { withUnlistedChoice } from "@helpers/members.utils";

type MemberChurchFieldsProps = {
  form: MemberFormApi;
  options: Pick<MemberFormOptions, "areas" | "departments">;
};

/** Status, join and first visit dates, area, membership number and departments. */
export function MemberChurchFields({ form, options }: MemberChurchFieldsProps) {
  const { register, control, formState } = form;
  const { errors, defaultValues } = formState;
  const { fields, form: copy } = MEMBERS_COPY;
  const areaOptions = withUnlistedChoice(
    toAreaOptions(options.areas),
    defaultValues?.areaId ?? null,
    MEMBERS_COPY.filters.unlistedArea,
  );
  return (
    <MemberFormSection legend={copy.sections.church}>
      <FormSelectField
        control={control}
        name="status"
        label={fields.status}
        options={MEMBER_STATUS_OPTIONS}
      />
      <FormField
        label={fields.joinedOn}
        type="date"
        error={errors.joinedOn?.message}
        {...register("joinedOn")}
      />
      <FormField
        label={fields.firstVisitOn}
        type="date"
        error={errors.firstVisitOn?.message}
        {...register("firstVisitOn")}
      />
      <FormSelectField
        control={control}
        name="areaId"
        label={fields.area}
        placeholder={copy.areaPlaceholder}
        options={areaOptions}
      />
      <FormField
        label={fields.membershipNumber}
        autoComplete="off"
        hint={copy.membershipNumberHint}
        error={errors.membershipNumber?.message}
        {...register("membershipNumber")}
      />
      <div className="sm:col-span-2">
        {options.departments.length === 0 ? (
          <EmptyState variant="compact" message={copy.noDepartments} />
        ) : (
          <CheckboxGroupField
            legend={fields.departments}
            options={toDepartmentOptions(options.departments)}
            error={errors.departmentIds?.message}
            {...register("departmentIds")}
          />
        )}
      </div>
    </MemberFormSection>
  );
}
