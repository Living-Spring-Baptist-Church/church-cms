"use client";

import { useSyncExternalStore } from "react";

import {
  chooseTheme,
  isDarkThemeApplied,
  subscribeToThemeChanges,
  THEME_NAMES,
} from "#helpers/theme.utils";
import { Icon } from "#icons/icon";
import { Button } from "#primitives/button/button";

export type ThemeToggleProps = {
  storageKey: string;
  label: string;
  className?: string;
};

// The server cannot know the theme; the head script applies it before paint and the icons follow
// the dark class through CSS, so only the pressed state catches up after hydration.
function readServerDarkTheme(): boolean {
  return false;
}

/** Switches between the light and dark theme at once and remembers the choice under storageKey. */
export function ThemeToggle({ storageKey, label, className }: ThemeToggleProps) {
  const isDark = useSyncExternalStore(
    subscribeToThemeChanges,
    isDarkThemeApplied,
    readServerDarkTheme,
  );

  function toggleTheme() {
    chooseTheme(isDarkThemeApplied() ? THEME_NAMES.light : THEME_NAMES.dark, storageKey);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={isDark}
      onClick={toggleTheme}
      className={className}
    >
      <Icon name="moon" className="size-5 dark:hidden" />
      <Icon name="sun" className="hidden size-5 dark:block" />
    </Button>
  );
}
