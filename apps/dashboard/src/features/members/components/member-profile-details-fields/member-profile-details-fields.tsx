"use client";

import type { UseFormReturn } from "react-hook-form";

import { FormField, TextareaField } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  CONTACT_METHOD_OPTIONS,
  HOW_JOINED_OPTIONS,
  MEMBER_PROFILE_TEXT_MAX_LENGTH,
} from "@core/data/member-profile.data";
import type {
  MemberProfileDetailsFormInput,
  MemberProfileDetailsFormValues,
} from "@core/schemas/member-profile.schema";
import { MemberFormSection } from "@features/members/components/member-form-section/member-form-section";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";

type MemberProfileDetailsFieldsProps = {
  form: UseFormReturn<MemberProfileDetailsFormInput, unknown, MemberProfileDetailsFormValues>;
};

type TextFieldName = Exclude<
  keyof MemberProfileDetailsFormInput,
  "preferredContactMethod" | "howJoined" | "leadershipTitles"
>;

type TextFieldConfig = {
  readonly name: TextFieldName;
  readonly type?: "date" | "tel";
  readonly hint?: string;
};

const fieldLabels = MEMBER_PROFILE_COPY.fields;
const sections = MEMBER_PROFILE_COPY.sections;
const phoneHint = MEMBERS_COPY.form.phoneHint;

const WORK_FIELDS: readonly TextFieldConfig[] = [
  { name: "preferredName" },
  { name: "occupation" },
  { name: "employer" },
  { name: "nationality" },
  { name: "primaryLanguage" },
];
const CONTACT_FIELDS: readonly TextFieldConfig[] = [
  { name: "secondPhone", type: "tel", hint: phoneHint },
];
const EMERGENCY_FIELDS: readonly TextFieldConfig[] = [
  { name: "emergencyContactName" },
  { name: "emergencyContactRelationship" },
  { name: "emergencyContactPhone", type: "tel", hint: phoneHint },
];
const FAITH_FIELDS: readonly TextFieldConfig[] = [
  { name: "savedOn", type: "date" },
  { name: "baptisedOn", type: "date" },
  { name: "baptismPlace" },
  { name: "marriedOn", type: "date" },
];

/** The field groups of the profile details form, rendered from typed lists. */
export function MemberProfileDetailsFields({ form }: MemberProfileDetailsFieldsProps) {
  const { errors } = form.formState;
  const renderTextFields = (fields: readonly TextFieldConfig[]) =>
    fields.map((field) => (
      <FormField
        key={field.name}
        label={fieldLabels[field.name]}
        type={field.type ?? "text"}
        hint={field.hint}
        maxLength={field.type === undefined ? MEMBER_PROFILE_TEXT_MAX_LENGTH : undefined}
        error={errors[field.name]?.message}
        {...form.register(field.name)}
      />
    ));

  return (
    <>
      <MemberFormSection legend={sections.work}>{renderTextFields(WORK_FIELDS)}</MemberFormSection>
      <MemberFormSection legend={sections.contact}>
        {renderTextFields(CONTACT_FIELDS)}
        <FormSelectField
          control={form.control}
          name="preferredContactMethod"
          label={fieldLabels.preferredContactMethod}
          placeholder={MEMBERS_COPY.form.notRecordedChoice}
          options={CONTACT_METHOD_OPTIONS}
        />
      </MemberFormSection>
      <MemberFormSection legend={sections.emergency}>
        {renderTextFields(EMERGENCY_FIELDS)}
      </MemberFormSection>
      <MemberFormSection legend={sections.faith}>
        {renderTextFields(FAITH_FIELDS)}
        <FormSelectField
          control={form.control}
          name="howJoined"
          label={fieldLabels.howJoined}
          placeholder={MEMBERS_COPY.form.notRecordedChoice}
          options={HOW_JOINED_OPTIONS}
        />
      </MemberFormSection>
      <MemberFormSection legend={sections.service}>
        <div className="sm:col-span-2">
          <TextareaField
            label={fieldLabels.leadershipTitles}
            hint={MEMBER_PROFILE_COPY.details.titlesHint}
            error={errors.leadershipTitles?.message}
            {...form.register("leadershipTitles")}
          />
        </div>
      </MemberFormSection>
    </>
  );
}
