import {
  buildColorSchemeScript as buildSharedColorSchemeScript,
  chooseTheme as chooseSharedTheme,
  isDarkThemeApplied,
  readStoredTheme as readSharedStoredTheme,
  subscribeToThemeChanges,
  type ThemeName,
} from "@lbc/ui";

import { THEME_STORAGE_KEY } from "@core/data/theme.data";

export { isDarkThemeApplied, subscribeToThemeChanges };

/** Builds the dashboard's pre-hydration color scheme script. */
export function buildColorSchemeScript(): string {
  return buildSharedColorSchemeScript(THEME_STORAGE_KEY);
}

/** The theme this device remembers for the dashboard, or null to follow the device setting. */
export function readStoredTheme(): ThemeName | null {
  return readSharedStoredTheme(THEME_STORAGE_KEY);
}

/** Applies `theme` at once and remembers it on this device for the dashboard. */
export function chooseTheme(theme: ThemeName): void {
  chooseSharedTheme(theme, THEME_STORAGE_KEY);
}
