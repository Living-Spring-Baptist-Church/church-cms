import type { SelectOption } from "@lbc/ui";

import {
  COMMON_TIME_ZONES,
  CURRENCIES,
  DEFAULT_TIME_ZONE,
  type Currency,
  type FinanceMode,
} from "@core/data/settings.data";
import type { ChurchSettings } from "@core/types/settings.types";

type ChurchSettingsNode = {
  readonly churchName: string;
  readonly currency: string;
  readonly timeZone: string;
  readonly financeMode: FinanceMode;
  readonly logoPath: string | null;
  readonly location: string | null;
  readonly updatedAt: string;
};

const LOGO_EXTENSIONS: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function toCurrency(code: string): Currency {
  return CURRENCIES.find((currency) => currency === code) ?? CURRENCIES[0];
}

/** Narrows the API row to the view model. The database only stores supported currencies. */
export function toChurchSettings(node: ChurchSettingsNode): ChurchSettings {
  return {
    churchName: node.churchName,
    currency: toCurrency(node.currency),
    timeZone: node.timeZone,
    financeMode: node.financeMode,
    logoPath: node.logoPath,
    location: node.location,
    updatedAt: node.updatedAt,
  };
}

/** The common zones, plus the saved zone when it is not one of them, so the select can show it. */
export function toTimeZoneOptions(savedTimeZone: string): readonly SelectOption[] {
  const timeZones = COMMON_TIME_ZONES.includes(savedTimeZone)
    ? COMMON_TIME_ZONES
    : [savedTimeZone, ...COMMON_TIME_ZONES];
  return timeZones.map((timeZone) => ({ value: timeZone, label: timeZone }));
}

/** The configured zone, or the church's home zone when the profile could not be read. */
export function timeZoneOf(settings: ChurchSettings | null): string {
  return settings?.timeZone ?? DEFAULT_TIME_ZONE;
}

/** A fresh object name for an uploaded logo, so a new logo never reuses a cached URL. */
export function buildLogoObjectPath(mimeType: string, uniqueId: string): string {
  return `logo-${uniqueId}.${LOGO_EXTENSIONS[mimeType] ?? "png"}`;
}
