import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AccountPanel } from "./account-panel";

const signOut = vi.fn(async () => {});

describe("AccountPanel", () => {
  it("should name the signed-in person and link to their account security", () => {
    render(<AccountPanel staffName="Demo Usher" signOut={signOut} placement="sidebar" />);

    const accountNavigation = screen.getByRole("navigation", { name: "Account" });
    expect(accountNavigation).toBeInTheDocument();
    const accountLink = screen.getByRole("link", { name: /Demo Usher/ });
    expect(accountLink).toHaveAttribute("href", "/account/security");
    expect(accountLink).toHaveTextContent("Account security");
  });

  it("should offer sign out", () => {
    render(<AccountPanel staffName="Demo Usher" signOut={signOut} placement="sheet" />);

    expect(screen.getByRole("button", { name: "Sign out" })).toHaveAttribute("type", "submit");
  });

  it("should use the sidebar colours in the sidebar and the sheet colours in the sheet", () => {
    const { rerender } = render(
      <AccountPanel staffName="Demo Usher" signOut={signOut} placement="sidebar" />,
    );
    expect(screen.getByRole("link", { name: /Demo Usher/ })).toHaveClass("text-sidebar-foreground");

    rerender(<AccountPanel staffName="Demo Usher" signOut={signOut} placement="sheet" />);
    expect(screen.getByRole("link", { name: /Demo Usher/ })).toHaveClass("text-popover-foreground");
  });

  it("should call onNavigate when the account link is followed", async () => {
    const handleNavigate = vi.fn();
    render(
      <AccountPanel
        staffName="Demo Usher"
        signOut={signOut}
        placement="sheet"
        onNavigate={handleNavigate}
      />,
    );

    await userEvent.click(screen.getByRole("link", { name: /Demo Usher/ }));

    expect(handleNavigate).toHaveBeenCalledOnce();
  });
});
