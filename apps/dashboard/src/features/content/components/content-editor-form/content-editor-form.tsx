"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";

import { Button, FormField, Tabs, TextareaField, showToast } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import { CONTENT_KIND_OPTIONS } from "@core/data/content.data";
import { ROUTES } from "@core/data/routes.data";
import type { ActionResult } from "@core/errors/app-error";
import {
  contentItemFormSchema,
  type ContentItemFormInput,
  type ContentItemFormValues,
  type SaveContentItemInput,
} from "@core/schemas/content.schema";
import { ContentImageField } from "@features/content/components/content-image-field/content-image-field";
import { MarkdownPreview } from "@features/content/components/markdown-preview/markdown-preview";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";
import { FormActionFooter } from "@features/visitors/components/form-action-footer/form-action-footer";
import { contentItemHref } from "@helpers/content.utils";
import { useFormAction } from "@helpers/use-form-action";

type ContentEditorFormProps = {
  itemId: string | null;
  defaultValues: ContentItemFormInput;
  savedImageUrl: string | null;
  timeZone: string;
  saveItem: (input: SaveContentItemInput) => Promise<ActionResult<string>>;
};

const copy = CONTENT_COPY.editor;
const MARKDOWN_TABS = [
  { id: "write", label: copy.writeTab },
  { id: "preview", label: copy.previewTab },
] as const;

type ContentBodySectionProps = {
  control: Control<ContentItemFormInput, unknown, ContentItemFormValues>;
  register: UseFormRegister<ContentItemFormInput>;
  errors: FieldErrors<ContentItemFormInput>;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
};

function ContentBodySection({
  control,
  register,
  errors,
  activeTab,
  onSelectTab,
}: ContentBodySectionProps) {
  const watchedBody = useWatch({ control, name: "body" });
  return (
    <Tabs
      tabs={MARKDOWN_TABS}
      selectedTabId={activeTab}
      onSelectTab={onSelectTab}
      label={copy.markdownTabsLabel}
    >
      {activeTab === "write" ? (
        <TextareaField
          label={copy.bodyLabel}
          hint={copy.bodyHint}
          rows={10}
          error={errors.body?.message}
          {...register("body")}
        />
      ) : (
        <div className="min-h-48 rounded-md border border-border bg-card p-4">
          <MarkdownPreview source={watchedBody} />
        </div>
      )}
    </Tabs>
  );
}

type ContentMetaFieldsProps = {
  control: Control<ContentItemFormInput, unknown, ContentItemFormValues>;
  register: UseFormRegister<ContentItemFormInput>;
  errors: FieldErrors<ContentItemFormInput>;
  timeZone: string;
};

function ContentTitleAndSlugFields({
  control,
  register,
  errors,
}: Omit<ContentMetaFieldsProps, "timeZone">) {
  const selectedKind = useWatch({ control, name: "kind" });
  const isQuote = selectedKind === "quote";
  return (
    <>
      <FormSelectField
        control={control}
        name="kind"
        label={copy.kindLabel}
        options={CONTENT_KIND_OPTIONS}
      />
      <FormField
        label={isQuote ? copy.quoteTitleLabel : copy.titleLabel}
        hint={isQuote ? copy.quoteTitleHint : undefined}
        error={errors.title?.message}
        {...register("title")}
      />
      {selectedKind === "page" ? (
        <FormField
          label={copy.slugLabel}
          hint={copy.slugHint}
          error={errors.slug?.message}
          {...register("slug")}
        />
      ) : null}
    </>
  );
}

function ContentScheduleFields({
  register,
  errors,
  timeZone,
}: Omit<ContentMetaFieldsProps, "control">) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <FormField
        type="datetime-local"
        label={copy.publishAtLabel}
        hint={copy.publishAtHint(timeZone)}
        error={errors.publishAt?.message}
        {...register("publishAt")}
      />
      <FormField
        type="datetime-local"
        label={copy.expiresAtLabel}
        hint={copy.expiresAtHint(timeZone)}
        error={errors.expiresAt?.message}
        {...register("expiresAt")}
      />
    </div>
  );
}

/** Draft editor for announcements, quotes, pages and weekly activities with live Markdown preview. */
export function ContentEditorForm({
  itemId,
  defaultValues,
  savedImageUrl,
  timeZone,
  saveItem,
}: ContentEditorFormProps) {
  const router = useRouter();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<string>("write");
  const { errorMessage, isPending, runAction } = useFormAction();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<ContentItemFormInput, unknown, ContentItemFormValues>({
    resolver: zodResolver(contentItemFormSchema),
    defaultValues,
  });

  const hasSavedImage = useWatch({ control, name: "imagePath" }) !== null;
  const isNew = itemId === null;

  const submit = handleSubmit((item) => {
    runAction(
      () => saveItem({ itemId, item, imageFile }),
      (savedId) => {
        showToast(isNew ? copy.created : copy.saved);
        if (isNew) {
          router.push(contentItemHref(savedId));
          return;
        }
        setImageFile(null);
        router.refresh();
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
      className="flex max-w-3xl flex-col gap-6"
    >
      <ContentTitleAndSlugFields control={control} register={register} errors={errors} />
      <ContentBodySection
        control={control}
        register={register}
        errors={errors}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />
      <ContentImageField
        savedImageUrl={hasSavedImage ? savedImageUrl : null}
        onFileChange={setImageFile}
        onRemove={() => {
          setValue("imagePath", null);
        }}
      />
      <ContentScheduleFields register={register} errors={errors} timeZone={timeZone} />
      <div className="flex flex-wrap items-center gap-4">
        <FormActionFooter
          errorMessage={errorMessage}
          isPending={isPending}
          submitLabel={isNew ? copy.submitNew : copy.submitEdit}
          pendingLabel={copy.submitting}
        />
        <Button asChild variant="outline">
          <Link href={ROUTES.content}>{copy.cancel}</Link>
        </Button>
      </div>
    </form>
  );
}
