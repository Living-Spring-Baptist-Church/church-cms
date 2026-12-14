import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ShellSignOutButton } from "./shell-sign-out-button";

const signOut = vi.fn(async () => {});

describe("ShellSignOutButton", () => {
  it("should offer sign out as a form submit button", () => {
    render(<ShellSignOutButton signOut={signOut} placement="sheet" />);

    expect(screen.getByRole("button", { name: "Sign out" })).toHaveAttribute("type", "submit");
  });

  it("should leave account security to the header", () => {
    render(<ShellSignOutButton signOut={signOut} placement="sidebar" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("should use the sidebar colours in the sidebar only", () => {
    const { rerender } = render(<ShellSignOutButton signOut={signOut} placement="sidebar" />);
    expect(screen.getByRole("button", { name: "Sign out" })).toHaveClass("text-sidebar-foreground");

    rerender(<ShellSignOutButton signOut={signOut} placement="sheet" />);
    expect(screen.getByRole("button", { name: "Sign out" })).not.toHaveClass(
      "text-sidebar-foreground",
    );
  });
});
