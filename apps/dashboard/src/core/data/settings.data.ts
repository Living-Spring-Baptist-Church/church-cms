import type { SelectOption } from "@lbc/ui";

import { SETTINGS_COPY } from "@core/copy/settings.copy";
import { CHURCH_TIME_ZONE } from "@core/data/church.data";
import { ROUTES } from "@core/data/routes.data";

/** Matches private.supported_currencies() in the database. */
export const CURRENCIES = ["GHS", "USD", "GBP", "EUR", "NGN"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Matches the public.finance_mode enum. */
export const FINANCE_MODES = ["summary", "itemised"] as const;
export type FinanceMode = (typeof FINANCE_MODES)[number];

/** Matches private.max_name_length() in the database. */
export const MAX_CHURCH_NAME_LENGTH = 200;

/** Used when the church profile cannot be read. */
export const DEFAULT_TIME_ZONE = CHURCH_TIME_ZONE;

/** The church is in Ghana, so Accra comes first; the rest cover where members commonly live. */
export const COMMON_TIME_ZONES: readonly string[] = [
  "Africa/Accra",
  "Africa/Lagos",
  "Africa/Johannesburg",
  "Africa/Nairobi",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Toronto",
  "Asia/Dubai",
  "UTC",
];

export const CURRENCY_OPTIONS: readonly SelectOption[] = CURRENCIES.map((currency) => ({
  value: currency,
  label: currency,
}));

export const FINANCE_MODE_OPTIONS: readonly SelectOption[] = FINANCE_MODES.map((mode) => ({
  value: mode,
  label: SETTINGS_COPY.church.financeModes[mode],
}));

/** The public storage bucket for the logo, with the limits the bucket enforces. */
export const CHURCH_LOGO_BUCKET = "church-logo";
export const CHURCH_LOGO_MAX_BYTES = 1_048_576;
export const CHURCH_LOGO_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const CHURCH_LOGO_ACCEPT = CHURCH_LOGO_MIME_TYPES.join(",");
/** Rendered size of an uploaded logo; CSS scales it to the slot's height. */
export const CHURCH_LOGO_SIZE_PIXELS = 96;

type SettingsSection = {
  readonly id: keyof typeof SETTINGS_COPY.sections;
  readonly label: string;
  readonly href: string;
};

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: "staff", label: SETTINGS_COPY.sections.staff, href: ROUTES.settingsStaff },
  { id: "church", label: SETTINGS_COPY.sections.church, href: ROUTES.settingsChurch },
];
