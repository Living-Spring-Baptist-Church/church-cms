"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { FormField, showToast } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { FOLLOW_UP_NOTES_MAX_LENGTH, FOLLOW_UP_STATUS_OPTIONS } from "@core/data/visitors.data";
import {
  saveFollowUpSchema,
  type SaveFollowUpInput,
  type SaveFollowUpValues,
} from "@core/schemas/visitors.schema";
import type { FollowUpAssignee, SaveFollowUpAction } from "@core/types/visitors.types";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";
import { FormActionFooter } from "@features/visitors/components/form-action-footer/form-action-footer";

import { useFormAction } from "@helpers/use-form-action";
import { toAssigneeOptions } from "@helpers/visitors.utils";

type FollowUpFormProps = {
  /** Every field of the follow-up being edited, or a new one (followupId null). */
  initialValues: SaveFollowUpInput;
  visitorName: string;
  /** Null when the staff list could not load: the form still saves, without a new assignee. */
  assignees: readonly FollowUpAssignee[] | null;
  saveFollowUp: SaveFollowUpAction;
  onSaved: () => void;
};

/** MEM-02: adds or edits a follow-up. A new one starts pending, so status is asked only when editing. */
export function FollowUpForm({
  initialValues,
  visitorName,
  assignees,
  saveFollowUp,
  onSaved,
}: FollowUpFormProps) {
  const copy = VISITORS_COPY.followUps;
  const isNew = initialValues.followupId === null;
  const { errorMessage, isPending, runAction } = useFormAction();
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<SaveFollowUpInput, unknown, SaveFollowUpValues>({
    resolver: zodResolver(saveFollowUpSchema),
    defaultValues: initialValues,
  });
  const assigneeOptions = toAssigneeOptions(assignees, initialValues.assignedTo ?? null);

  const submit = handleSubmit((followUp) => {
    runAction(
      () => saveFollowUp(followUp),
      () => {
        if (isNew) {
          reset(initialValues);
        }
        showToast(isNew ? copy.added(visitorName) : copy.saved(visitorName));
        onSaved();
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
      {isNew ? null : (
        <FormSelectField
          control={control}
          name="status"
          label={copy.status}
          options={FOLLOW_UP_STATUS_OPTIONS}
        />
      )}
      <FormSelectField
        control={control}
        name="assignedTo"
        label={copy.assignee}
        placeholder={copy.assigneePlaceholder}
        hint={assignees === null ? copy.assigneeUnavailable : undefined}
        options={assigneeOptions}
      />
      <FormField
        label={copy.dueOn}
        type="date"
        error={errors.dueOn?.message}
        {...register("dueOn")}
      />
      <FormField
        label={copy.notes}
        hint={copy.notesHint}
        maxLength={FOLLOW_UP_NOTES_MAX_LENGTH}
        error={errors.notes?.message}
        {...register("notes")}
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
