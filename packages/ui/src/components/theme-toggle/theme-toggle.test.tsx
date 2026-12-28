import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { DARK_THEME_CLASS } from "#helpers/theme.utils";

import { ThemeToggle } from "./theme-toggle";

const STORAGE_KEY = "lbc-ui-test-theme";
const LABEL = "Use dark theme";

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.className = "";
});

describe("ThemeToggle", () => {
  it("should toggle between light and dark theme and remember the choice", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle storageKey={STORAGE_KEY} label={LABEL} />);
    const toggle = screen.getByRole("button", { name: LABEL });

    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(document.documentElement.classList.contains(DARK_THEME_CLASS)).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("dark");
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    await user.click(toggle);
    expect(document.documentElement.classList.contains(DARK_THEME_CLASS)).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("light");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("should reflect external theme changes and forward className", async () => {
    const { container } = render(
      <ThemeToggle storageKey={STORAGE_KEY} label={LABEL} className="text-sidebar-foreground" />,
    );

    await act(async () => {
      document.documentElement.classList.add(DARK_THEME_CLASS);
      await Promise.resolve();
    });

    expect(screen.getByRole("button", { name: LABEL })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: LABEL })).toHaveClass("text-sidebar-foreground");
    const [moon, sun] = container.querySelectorAll("svg");
    expect(moon).toHaveClass("dark:hidden");
    expect(sun).toHaveClass("hidden", "dark:block");
  });
});
