import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DARK_COLOR_SCHEME_QUERY,
  DARK_THEME_CLASS,
  THEME_CHOICE_ATTRIBUTE,
  THEME_STORAGE_KEY,
} from "@core/data/theme.data";

import {
  buildColorSchemeScript,
  chooseTheme,
  isDarkThemeApplied,
  readStoredTheme,
  subscribeToThemeChanges,
} from "./theme.utils";

type ChangeListener = () => void;

type FakeDarkQuery = {
  readonly matches: boolean;
  readonly media: string;
  readonly addEventListener: (eventName: string, listener: ChangeListener) => void;
};

function installFakeDevice(prefersDark: boolean) {
  const device = { prefersDark, listeners: [] as ChangeListener[], queries: [] as string[] };
  const matchMedia = vi.fn((media: string): FakeDarkQuery => {
    device.queries.push(media);
    return {
      get matches() {
        return device.prefersDark;
      },
      media,
      addEventListener: (eventName, listener) => {
        if (eventName === "change") device.listeners.push(listener);
      },
    };
  });
  vi.stubGlobal("matchMedia", matchMedia);
  return {
    device,
    changeSetting: (nextPrefersDark: boolean) => {
      device.prefersDark = nextPrefersDark;
      device.listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

function runColorSchemeScript() {
  // The script is plain browser JavaScript that the layout inlines; run it the way the page does.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const executeScript = new Function(buildColorSchemeScript()) as () => void;
  executeScript();
}

function hasDarkTheme() {
  return document.documentElement.classList.contains(DARK_THEME_CLASS);
}

function blockStorage() {
  const storageError = new Error("Storage is blocked");
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw storageError;
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw storageError;
  });
}

/** Another tab changing the remembered theme: the browser fires `storage` in every other tab. */
function changeThemeInAnotherTab(theme: string) {
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: theme }));
}

// Each run of the script adds a window listener; remove them so one test never reacts to another.
function spyOnWindowListeners() {
  return vi.spyOn(window, "addEventListener");
}
let addWindowListener: ReturnType<typeof spyOnWindowListeners>;

beforeEach(() => {
  addWindowListener = spyOnWindowListeners();
});

afterEach(() => {
  addWindowListener.mock.calls.forEach(([eventName, listener]) => {
    window.removeEventListener(eventName, listener);
  });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute(THEME_CHOICE_ATTRIBUTE);
});

describe("buildColorSchemeScript", () => {
  it("should apply the dark theme when the device prefers dark", () => {
    const { device } = installFakeDevice(true);

    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(true);
    expect(device.queries).toEqual([DARK_COLOR_SCHEME_QUERY]);
  });

  it("should keep the light theme when the device prefers light", () => {
    installFakeDevice(false);

    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(false);
  });

  it("should keep classes already on the page, such as the font variable", () => {
    document.documentElement.className = "font-variable";
    installFakeDevice(true);

    runColorSchemeScript();

    expect(document.documentElement.classList.contains("font-variable")).toBe(true);
    expect(hasDarkTheme()).toBe(true);
  });

  it("should switch theme when the device setting changes while the page is open", () => {
    const { changeSetting } = installFakeDevice(false);
    runColorSchemeScript();

    changeSetting(true);
    expect(hasDarkTheme()).toBe(true);

    changeSetting(false);
    expect(hasDarkTheme()).toBe(false);
  });

  it("should leave the page light and not throw when the browser cannot read the setting", () => {
    vi.stubGlobal("matchMedia", undefined);

    expect(() => {
      runColorSchemeScript();
    }).not.toThrow();
    expect(hasDarkTheme()).toBe(false);
  });

  it("should be a self-contained statement with no characters that could close the script tag", () => {
    const script = buildColorSchemeScript();

    expect(script).not.toMatch(/<\/script/i);
    expect(script).not.toMatch(/\b(import|require)\b/);
  });

  it("should apply a remembered dark choice even when the device prefers light", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    installFakeDevice(false);

    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(true);
  });

  it("should keep a remembered light choice even when the device prefers dark", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    installFakeDevice(true);

    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(false);
  });

  it("should stop following the device setting once a theme has been chosen", () => {
    const { changeSetting } = installFakeDevice(false);
    runColorSchemeScript();
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    changeSetting(true);

    expect(hasDarkTheme()).toBe(false);
  });

  it("should follow the device when the remembered value is not a theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    installFakeDevice(true);

    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(true);
  });

  it("should follow the device and not throw when storage is blocked", () => {
    blockStorage();
    installFakeDevice(true);

    expect(() => {
      runColorSchemeScript();
    }).not.toThrow();
    expect(hasDarkTheme()).toBe(true);
  });

  it("should apply a remembered choice when the browser cannot read the device setting", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    vi.stubGlobal("matchMedia", undefined);

    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(true);
  });
});

describe("buildColorSchemeScript across tabs and blocked storage", () => {
  it("should apply a theme chosen in another tab", () => {
    installFakeDevice(false);
    runColorSchemeScript();

    changeThemeInAnotherTab("dark");
    expect(hasDarkTheme()).toBe(true);

    changeThemeInAnotherTab("light");
    expect(hasDarkTheme()).toBe(false);
  });

  it("should ignore storage changes to other keys", () => {
    installFakeDevice(false);
    runColorSchemeScript();
    document.documentElement.classList.add(DARK_THEME_CLASS);

    window.dispatchEvent(new StorageEvent("storage", { key: "another-key", newValue: "x" }));

    expect(hasDarkTheme()).toBe(true);
  });

  it("should follow the device again when another tab clears all storage", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    installFakeDevice(false);
    runColorSchemeScript();
    expect(hasDarkTheme()).toBe(true);

    window.localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));

    expect(hasDarkTheme()).toBe(false);
  });

  it("should keep a choice made while storage is blocked when the device setting changes", () => {
    blockStorage();
    const { changeSetting } = installFakeDevice(false);
    runColorSchemeScript();

    chooseTheme("dark");
    changeSetting(false);

    expect(hasDarkTheme()).toBe(true);
  });
});

describe("readStoredTheme", () => {
  it("should return the remembered theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");

    expect(readStoredTheme()).toBe("dark");
  });

  it("should return null when nothing or something unknown is remembered", () => {
    expect(readStoredTheme()).toBeNull();

    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readStoredTheme()).toBeNull();
  });

  it("should return null when storage is blocked", () => {
    blockStorage();

    expect(readStoredTheme()).toBeNull();
  });
});

describe("chooseTheme", () => {
  it("should apply the dark theme at once and remember it", () => {
    chooseTheme("dark");

    expect(isDarkThemeApplied()).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("should apply the light theme and remember it, keeping other classes", () => {
    document.documentElement.className = `font-variable ${DARK_THEME_CLASS}`;

    chooseTheme("light");

    expect(isDarkThemeApplied()).toBe(false);
    expect(document.documentElement.classList.contains("font-variable")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("should still apply the theme, keep it in the page and not throw when storage is blocked", () => {
    blockStorage();

    expect(() => {
      chooseTheme("dark");
    }).not.toThrow();
    expect(isDarkThemeApplied()).toBe(true);
    expect(document.documentElement.getAttribute(THEME_CHOICE_ATTRIBUTE)).toBe("dark");
  });
});

describe("subscribeToThemeChanges", () => {
  it("should notify when the theme class changes and stop after unsubscribing", async () => {
    const onThemeChange = vi.fn();
    const unsubscribe = subscribeToThemeChanges(onThemeChange);

    chooseTheme("dark");
    await vi.waitFor(() => {
      expect(onThemeChange).toHaveBeenCalledTimes(1);
    });

    unsubscribe();
    chooseTheme("light");
    await Promise.resolve();
    expect(onThemeChange).toHaveBeenCalledTimes(1);
  });
});
