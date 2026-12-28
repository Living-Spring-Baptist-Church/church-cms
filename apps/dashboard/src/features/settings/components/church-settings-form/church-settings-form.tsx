"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm, useWatch, type Control } from "react-hook-form";

import { Alert, Button, FormField, showToast } from "@lbc/ui";

import { SETTINGS_COPY } from "@core/copy/settings.copy";
import { CURRENCY_OPTIONS, FINANCE_MODE_OPTIONS } from "@core/data/settings.data";
import type { ActionResult } from "@core/errors/app-error";
import {
  churchSettingsSchema,
  type ChurchSettingsInput,
  type ChurchSettingsValues,
  type SaveChurchSettingsInput,
} from "@core/schemas/settings.schema";
import type { ChurchSettings } from "@core/types/settings.types";
import { ChurchLogoField } from "@features/settings/components/church-logo-field/church-logo-field";
import { FormSelectField } from "@features/settings/components/form-select-field/form-select-field";
import { toTimeZoneOptions } from "@helpers/settings.utils";

type ChurchSettingsFormProps = {
  settings: ChurchSettings;
  /** The saved logo's public URL, or null when none is set. */
  logoUrl: string | null;
  saveSettings: (input: SaveChurchSettingsInput) => Promise<ActionResult>;
};

const copy = SETTINGS_COPY.church;

type ChurchProfileSelectFieldsProps = {
  control: Control<ChurchSettingsInput, unknown, ChurchSettingsValues>;
  timeZone: string;
};

function ChurchProfileSelectFields({ control, timeZone }: ChurchProfileSelectFieldsProps) {
  return (
    <>
      <FormSelectField
        control={control}
        name="currency"
        label={copy.currencyLabel}
        options={CURRENCY_OPTIONS}
      />
      <FormSelectField
        control={control}
        name="timeZone"
        label={copy.timeZoneLabel}
        hint={copy.timeZoneHint}
        options={toTimeZoneOptions(timeZone)}
      />
      <FormSelectField
        control={control}
        name="financeMode"
        label={copy.financeModeLabel}
        options={FINANCE_MODE_OPTIONS}
      />
    </>
  );
}

/** SET-01: the church profile form. The server action and the database check every rule again. */
export function ChurchSettingsForm({ settings, logoUrl, saveSettings }: ChurchSettingsFormProps) {
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<ChurchSettingsInput, unknown, ChurchSettingsValues>({
    resolver: zodResolver(churchSettingsSchema),
    defaultValues: settings,
  });
  const hasSavedLogo = useWatch({ control, name: "logoPath" }) !== null;

  const submit = handleSubmit((values) => {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await saveSettings({ settings: values, logoFile });
      startTransition(() => {
        if (result.ok) {
          showToast(copy.saved);
          return;
        }
        setErrorMessage(result.error.message);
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
      className="flex max-w-xl flex-col gap-6"
    >
      <FormField
        label={copy.nameLabel}
        autoComplete="organization"
        error={errors.churchName?.message}
        {...register("churchName")}
      />
      <FormField
        label={copy.locationLabel}
        hint={copy.locationHint}
        error={errors.location?.message}
        {...register("location")}
      />
      <ChurchLogoField
        savedLogoUrl={hasSavedLogo ? logoUrl : null}
        onFileChange={setLogoFile}
        onRemove={() => {
          setValue("logoPath", null);
        }}
      />
      <ChurchProfileSelectFields control={control} timeZone={settings.timeZone} />
      <div aria-live="polite">
        {errorMessage === null ? null : <Alert variant="destructive">{errorMessage}</Alert>}
      </div>
      <Button type="submit" disabled={isPending} aria-busy={isPending} className="self-start">
        {isPending ? copy.submitting : copy.submit}
      </Button>
    </form>
  );
}
