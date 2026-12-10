import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { DARK_THEME_CLASS, THEME_STORAGE_KEY } from "@core/data/theme.data";

import { ThemeToggle } from "./theme-toggle";

function hasDarkTheme() {
  return document.documentElement.classList.contains(DARK_THEME_CLASS);
}

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.className = "";
});

describe("ThemeToggle", () => {
  it("should offer the dark theme, not pressed, when the page is light", () => {
    render(<ThemeToggle />);

    expect(screen.getByRole("button", { name: "Use dark theme" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("should show as pressed when the page is already dark", () => {
    document.documentElement.classList.add(DARK_THEME_CLASS);

    render(<ThemeToggle />);

    expect(screen.getByRole("button", { name: "Use dark theme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("should switch to dark at once and remember it when clicked", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const toggle = screen.getByRole("button", { name: "Use dark theme" });

    await user.click(toggle);

    expect(hasDarkTheme()).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  it("should switch back to light from the keyboard", async () => {
    document.documentElement.classList.add(DARK_THEME_CLASS);
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.tab();
    expect(screen.getByRole("button", { name: "Use dark theme" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(hasDarkTheme()).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(screen.getByRole("button", { name: "Use dark theme" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("should follow a theme change made elsewhere, such as the device setting", async () => {
    render(<ThemeToggle />);

    await act(async () => {
      document.documentElement.classList.add(DARK_THEME_CLASS);
      await Promise.resolve();
    });

    expect(screen.getByRole("button", { name: "Use dark theme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("should show a moon in light mode and a sun in dark mode through the dark class", () => {
    const { container } = render(<ThemeToggle className="text-sidebar-foreground" />);

    const [moon, sun] = container.querySelectorAll("svg");
    expect(moon).toHaveClass("dark:hidden");
    expect(sun).toHaveClass("hidden", "dark:block");
    expect(screen.getByRole("button")).toHaveClass("text-sidebar-foreground");
  });
});
