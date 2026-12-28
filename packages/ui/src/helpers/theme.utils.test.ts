import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildColorSchemeScript,
  chooseTheme,
  DARK_COLOR_SCHEME_QUERY,
  DARK_THEME_CLASS,
  isDarkThemeApplied,
  readStoredTheme,
  subscribeToThemeChanges,
  THEME_CHOICE_ATTRIBUTE,
} from "./theme.utils";

const STORAGE_KEY = "lbc-test-theme";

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
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const executeScript = new Function(buildColorSchemeScript(STORAGE_KEY)) as () => void;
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
  it("should follow the device setting and react to changes", () => {
    const { device, changeSetting } = installFakeDevice(true);
    runColorSchemeScript();

    expect(hasDarkTheme()).toBe(true);
    expect(device.queries).toEqual([DARK_COLOR_SCHEME_QUERY]);

    changeSetting(false);
    expect(hasDarkTheme()).toBe(false);
  });

  it("should honour remembered choices and ignore invalid ones", () => {
    window.localStorage.setItem(STORAGE_KEY, "dark");
    installFakeDevice(false);
    runColorSchemeScript();
    expect(hasDarkTheme()).toBe(true);

    window.localStorage.setItem(STORAGE_KEY, "sepia");
    runColorSchemeScript();
    expect(hasDarkTheme()).toBe(false);
  });

  it("should apply updates from another tab and tolerate blocked storage or missing matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(() => {
      runColorSchemeScript();
    }).not.toThrow();

    window.localStorage.setItem(STORAGE_KEY, "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, newValue: "dark" }));
    expect(hasDarkTheme()).toBe(true);

    window.dispatchEvent(new StorageEvent("storage", { key: "other", newValue: "light" }));
    expect(hasDarkTheme()).toBe(true);

    blockStorage();
    expect(() => {
      runColorSchemeScript();
    }).not.toThrow();
  });

  it("should not contain characters that could close a script tag", () => {
    const script = buildColorSchemeScript(STORAGE_KEY);
    expect(script).not.toMatch(/<\/script/i);
  });
});

describe("readStoredTheme and chooseTheme", () => {
  it("should store, read, and handle blocked storage", () => {
    expect(readStoredTheme(STORAGE_KEY)).toBeNull();

    chooseTheme("dark", STORAGE_KEY);
    expect(isDarkThemeApplied()).toBe(true);
    expect(readStoredTheme(STORAGE_KEY)).toBe("dark");

    chooseTheme("light", STORAGE_KEY);
    expect(isDarkThemeApplied()).toBe(false);
    expect(readStoredTheme(STORAGE_KEY)).toBe("light");

    window.localStorage.setItem(STORAGE_KEY, "unknown");
    expect(readStoredTheme(STORAGE_KEY)).toBeNull();

    blockStorage();
    expect(readStoredTheme(STORAGE_KEY)).toBeNull();
    chooseTheme("dark", STORAGE_KEY);
    expect(isDarkThemeApplied()).toBe(true);
    expect(document.documentElement.getAttribute(THEME_CHOICE_ATTRIBUTE)).toBe("dark");
  });
});

describe("subscribeToThemeChanges", () => {
  it("should notify when the theme class changes and stop after unsubscribe", async () => {
    const onThemeChange = vi.fn();
    const unsubscribe = subscribeToThemeChanges(onThemeChange);

    chooseTheme("dark", STORAGE_KEY);
    await vi.waitFor(() => {
      expect(onThemeChange).toHaveBeenCalledTimes(1);
    });

    unsubscribe();
    chooseTheme("light", STORAGE_KEY);
    await Promise.resolve();
    expect(onThemeChange).toHaveBeenCalledTimes(1);
  });
});
