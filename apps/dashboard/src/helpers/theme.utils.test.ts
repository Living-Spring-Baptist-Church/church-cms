import { afterEach, describe, expect, it, vi } from "vitest";

import { DARK_THEME_CLASS, THEME_CHOICE_ATTRIBUTE, THEME_STORAGE_KEY } from "@core/data/theme.data";

import {
  buildColorSchemeScript,
  chooseTheme,
  isDarkThemeApplied,
  readStoredTheme,
  subscribeToThemeChanges,
} from "./theme.utils";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute(THEME_CHOICE_ATTRIBUTE);
});

describe("dashboard theme helpers", () => {
  it("should embed the dashboard storage key in the pre-hydration script", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const script = buildColorSchemeScript();

    expect(script).toContain(THEME_STORAGE_KEY);
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const runScript = new Function(script) as () => void;
    runScript();

    expect(document.documentElement.classList.contains(DARK_THEME_CLASS)).toBe(true);
  });

  it("should persist and read dark and light choices under the dashboard key", () => {
    expect(readStoredTheme()).toBeNull();

    chooseTheme("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(readStoredTheme()).toBe("dark");
    expect(isDarkThemeApplied()).toBe(true);

    chooseTheme("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(readStoredTheme()).toBe("light");
    expect(isDarkThemeApplied()).toBe(false);
  });

  it("should notify subscribers on theme changes until unsubscribed", async () => {
    const listener = vi.fn();
    const stop = subscribeToThemeChanges(listener);

    chooseTheme("dark");
    await vi.waitFor(() => {
      expect(listener).toHaveBeenCalledTimes(1);
    });

    stop();
    chooseTheme("light");
    await Promise.resolve();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
