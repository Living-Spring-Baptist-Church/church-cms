"use client";

import { ThemeToggle as SharedThemeToggle } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { THEME_STORAGE_KEY } from "@core/data/theme.data";

type ThemeToggleProps = {
  className?: string;
};

/** Switches between the light and dark theme at once and remembers the choice on this device. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  return (
    <SharedThemeToggle
      storageKey={THEME_STORAGE_KEY}
      label={SHELL_COPY.darkThemeToggle}
      className={className}
    />
  );
}
