import { z } from "zod";

import { SETTINGS_COPY } from "@core/copy/settings.copy";
import {
  CHURCH_LOGO_MAX_BYTES,
  CHURCH_LOGO_MIME_TYPES,
  CURRENCIES,
  FINANCE_MODES,
  MAX_CHURCH_NAME_LENGTH,
} from "@core/data/settings.data";
import { isValidTimeZone } from "@helpers/date.utils";

const { validation } = SETTINGS_COPY.church;

/** Mirrors public.update_church_settings: the database checks every rule again. */
export const churchSettingsSchema = z.object({
  churchName: z
    .string()
    .trim()
    .min(1, { error: validation.nameRequired })
    .max(MAX_CHURCH_NAME_LENGTH, { error: validation.nameTooLong }),
  currency: z.enum(CURRENCIES, { error: validation.currencyRequired }),
  timeZone: z.string().refine(isValidTimeZone, { error: validation.timeZoneInvalid }),
  financeMode: z.enum(FINANCE_MODES, { error: validation.financeModeRequired }),
  /** The logo already stored, kept as it is; null removes it. */
  logoPath: z
    .string()
    .trim()
    .nullable()
    .transform((path) => (path === "" ? null : path)),
  /** Optional public address or location snippet; blank clears it. */
  location: z
    .string()
    .trim()
    .max(MAX_CHURCH_NAME_LENGTH, { error: validation.locationTooLong })
    .nullable()
    .transform((location) => (location === "" ? null : location)),
});

export type ChurchSettingsInput = z.input<typeof churchSettingsSchema>;
export type ChurchSettingsValues = z.output<typeof churchSettingsSchema>;

/** The bucket enforces the same limits; checking first gives a plain message before any upload. */
export const churchLogoFileSchema = z
  .file()
  .max(CHURCH_LOGO_MAX_BYTES, { error: validation.logoTooLarge })
  .mime([...CHURCH_LOGO_MIME_TYPES], { error: validation.logoType });

export const saveChurchSettingsSchema = z.object({
  settings: churchSettingsSchema,
  /** A new logo to upload, replacing logoPath. */
  logoFile: churchLogoFileSchema.nullable(),
});

export type SaveChurchSettingsInput = z.input<typeof saveChurchSettingsSchema>;
