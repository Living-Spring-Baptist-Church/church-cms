import {
  DARK_COLOR_SCHEME_QUERY,
  DARK_THEME_CLASS,
  THEME_CHOICE_ATTRIBUTE,
  THEME_NAMES,
  THEME_STORAGE_KEY,
} from "@core/data/theme.data";
import type { ThemeName } from "@core/types/theme.types";

/**
 * Builds the inline script the root layout puts in <head>. It runs before the first paint, so
 * neither a remembered choice nor a dark device ever sees a light flash. Until the person picks a
 * theme it keeps following the device setting while open, and a choice made in another tab applies
 * here too. It is a string because it must run before React loads; values are JSON encoded so they
 * stay safe.
 */
export function buildColorSchemeScript(): string {
  const themeClass = JSON.stringify(DARK_THEME_CLASS);
  const darkQuery = JSON.stringify(DARK_COLOR_SCHEME_QUERY);
  const storageKey = JSON.stringify(THEME_STORAGE_KEY);
  const lightTheme = JSON.stringify(THEME_NAMES.light);
  const darkTheme = JSON.stringify(THEME_NAMES.dark);
  const choiceAttribute = JSON.stringify(THEME_CHOICE_ATTRIBUTE);
  return [
    "(function () {",
    "  var root = document.documentElement;",
    "  var darkQuery =",
    `    typeof window.matchMedia === 'function' ? window.matchMedia(${darkQuery}) : null;`,
    "  function asTheme(candidate) {",
    `    return candidate === ${lightTheme} || candidate === ${darkTheme} ? candidate : null;`,
    "  }",
    "  function readChoice() {",
    "    var storedChoice = null;",
    "    try {",
    `      storedChoice = asTheme(window.localStorage.getItem(${storageKey}));`,
    "    } catch (storageError) {",
    "      storedChoice = null;",
    "    }",
    `    return storedChoice !== null ? storedChoice : asTheme(root.getAttribute(${choiceAttribute}));`,
    "  }",
    "  function applyColorScheme() {",
    "    var choice = readChoice();",
    "    var prefersDark = darkQuery !== null && darkQuery.matches;",
    `    root.classList.toggle(${themeClass}, choice === null ? prefersDark : choice === ${darkTheme});`,
    "  }",
    "  applyColorScheme();",
    "  if (darkQuery !== null) darkQuery.addEventListener('change', applyColorScheme);",
    "  window.addEventListener('storage', function (storageEvent) {",
    `    if (storageEvent.key === null || storageEvent.key === ${storageKey}) applyColorScheme();`,
    "  });",
    "})();",
  ].join("\n");
}

function isThemeName(candidate: string | null): candidate is ThemeName {
  return candidate === THEME_NAMES.light || candidate === THEME_NAMES.dark;
}

/** The theme this device remembers, or null to follow the device setting. */
export function readStoredTheme(): ThemeName | null {
  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeName(storedTheme) ? storedTheme : null;
  } catch {
    // Storage can be blocked (private browsing, strict privacy settings): follow the device instead.
    return null;
  }
}

/** True when the dark tokens are applied to the page right now. */
export function isDarkThemeApplied(): boolean {
  return document.documentElement.classList.contains(DARK_THEME_CLASS);
}

/** Calls `onThemeChange` whenever the theme class on <html> changes; returns the unsubscribe. */
export function subscribeToThemeChanges(onThemeChange: () => void): () => void {
  const observer = new MutationObserver(onThemeChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => {
    observer.disconnect();
  };
}

/** Applies `theme` at once and remembers it on this device, so reloads and sign-ins keep it. */
export function chooseTheme(theme: ThemeName): void {
  const root = document.documentElement;
  root.setAttribute(THEME_CHOICE_ATTRIBUTE, theme);
  root.classList.toggle(DARK_THEME_CLASS, theme === THEME_NAMES.dark);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked: the attribute above keeps the choice until the page is closed.
  }
}
