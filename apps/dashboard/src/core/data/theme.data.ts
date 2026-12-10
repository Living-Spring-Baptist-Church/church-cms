import type { ThemeName } from "@core/types/theme.types";

/** The class that switches packages/config/theme.css to its dark tokens (see its `.dark` block). */
export const DARK_THEME_CLASS = "dark";

/** The device setting the dashboard follows until the person picks a theme with the toggle. */
export const DARK_COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)";

/** Where this device remembers the theme picked with the toggle. Absent means follow the device. */
export const THEME_STORAGE_KEY = "lbc-dashboard-theme";

/**
 * The choice made in this page, kept on <html> as well, so it still wins over the device setting
 * when storage is blocked and the choice cannot be remembered.
 */
export const THEME_CHOICE_ATTRIBUTE = "data-theme-choice";

export const THEME_NAMES = {
  light: "light",
  dark: "dark",
} as const satisfies Record<ThemeName, ThemeName>;
