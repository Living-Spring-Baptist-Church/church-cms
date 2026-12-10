"use client";

import { useSyncExternalStore } from "react";

import { Button, Icon } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { THEME_NAMES } from "@core/data/theme.data";
import { chooseTheme, isDarkThemeApplied, subscribeToThemeChanges } from "@helpers/theme.utils";

type ThemeToggleProps = {
  className?: string;
};

// The server cannot know the theme; the head script applies it before paint and the icons follow
// the dark class through CSS, so only the pressed state catches up after hydration.
function readServerDarkTheme(): boolean {
  return false;
}

/** Switches between the light and dark theme at once and remembers the choice on this device. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const isDark = useSyncExternalStore(
    subscribeToThemeChanges,
    isDarkThemeApplied,
    readServerDarkTheme,
  );

  function toggleTheme() {
    chooseTheme(isDarkThemeApplied() ? THEME_NAMES.light : THEME_NAMES.dark);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={SHELL_COPY.darkThemeToggle}
      aria-pressed={isDark}
      onClick={toggleTheme}
      className={className}
    >
      <Icon name="moon" className="size-5 dark:hidden" />
      <Icon name="sun" className="hidden size-5 dark:block" />
    </Button>
  );
}
