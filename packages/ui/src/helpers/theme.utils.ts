export type ThemeName = "light" | "dark";

/** The class that switches packages/config/theme.css to its dark tokens (see its `.dark` block). */
export const DARK_THEME_CLASS = "dark";

/** The device setting pages follow until the person picks a theme with the toggle. */
export const DARK_COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)";

/**
 * The choice made in this page, kept on <html> as well, so it still wins over the device setting
 * when storage is blocked and the choice cannot be remembered.
 */
export const THEME_CHOICE_ATTRIBUTE = "data-theme-choice";

export const THEME_NAMES = {
  light: "light",
  dark: "dark",
} as const satisfies Record<ThemeName, ThemeName>;

/**
 * Builds the inline script the root layout puts in <head>. It runs before the first paint, so
 * neither a remembered choice nor a dark device ever sees a light flash. Until the person picks a
 * theme it keeps following the device setting while open, and a choice made in another tab applies
 * here too. Values are JSON encoded so they stay safe.
 */
export function buildColorSchemeScript(storageKey: string): string {
  const themeClass = JSON.stringify(DARK_THEME_CLASS);
  const darkQuery = JSON.stringify(DARK_COLOR_SCHEME_QUERY);
  const encodedStorageKey = JSON.stringify(storageKey);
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
    `      storedChoice = asTheme(window.localStorage.getItem(${encodedStorageKey}));`,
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
    `    if (storageEvent.key === null || storageEvent.key === ${encodedStorageKey}) applyColorScheme();`,
    "  });",
    "})();",
  ].join("\n");
}

function isThemeName(candidate: string | null): candidate is ThemeName {
  return candidate === THEME_NAMES.light || candidate === THEME_NAMES.dark;
}

/** The theme this device remembers under storageKey, or null to follow the device setting. */
export function readStoredTheme(storageKey: string): ThemeName | null {
  try {
    const storedTheme = window.localStorage.getItem(storageKey);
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

/** Applies `theme` at once and remembers it on this device under storageKey. */
export function chooseTheme(theme: ThemeName, storageKey: string): void {
  const root = document.documentElement;
  root.setAttribute(THEME_CHOICE_ATTRIBUTE, theme);
  root.classList.toggle(DARK_THEME_CLASS, theme === THEME_NAMES.dark);
  try {
    window.localStorage.setItem(storageKey, theme);
  } catch {
    // Storage can be blocked: the attribute above keeps the choice until the page is closed.
  }
}
