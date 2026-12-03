import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { NavigationModule } from "@core/types/navigation.types";

import { AppNavItem } from "./app-nav-item";

const mocks = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

const MEMBERS_MODULE: NavigationModule = {
  id: "members",
  label: "Members",
  href: "/members",
  icon: "users",
  isAvailable: true,
  allowedRoles: ["usher"],
};
const GROUPS_MODULE: NavigationModule = {
  ...MEMBERS_MODULE,
  id: "groups",
  label: "Groups",
  href: "/groups",
  isAvailable: false,
};

beforeEach(() => {
  mocks.pathname = "/";
});

describe("AppNavItem", () => {
  it("should mark the link as the current page when the path is its route", () => {
    mocks.pathname = "/members";
    render(<AppNavItem module={MEMBERS_MODULE} placement="sidebar" />);

    const membersLink = screen.getByRole("link", { name: "Members" });
    expect(membersLink).toHaveAttribute("aria-current", "page");
    expect(membersLink).toHaveClass("bg-sidebar-active/15");
  });

  it("should not mark the link as current for another route", () => {
    render(<AppNavItem module={MEMBERS_MODULE} placement="sidebar" />);

    expect(screen.getByRole("link", { name: "Members" })).not.toHaveAttribute("aria-current");
  });

  it("should switch the highlight instantly, with no transition on the item", () => {
    mocks.pathname = "/members";
    render(<AppNavItem module={MEMBERS_MODULE} placement="sidebar" />);

    expect(screen.getByRole("link", { name: "Members" }).className).not.toMatch(
      /transition|duration/,
    );
  });

  it("should show an unbuilt module as text with a visible note, not as a link", () => {
    render(<AppNavItem module={GROUPS_MODULE} placement="sidebar" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Groups")).toBeInTheDocument();
    expect(screen.getByText("Not available yet")).not.toHaveClass("sr-only");
  });

  it("should keep the note for screen readers only in the tab bar", () => {
    render(<AppNavItem module={GROUPS_MODULE} placement="tab" />);

    expect(screen.getByText("Not available yet")).toHaveClass("sr-only");
  });

  it("should highlight the current module's icon pill in the tab bar", () => {
    mocks.pathname = "/members/new";
    render(<AppNavItem module={MEMBERS_MODULE} placement="tab" />);

    const membersLink = screen.getByRole("link", { name: "Members" });
    expect(membersLink).toHaveAttribute("aria-current", "page");
    expect(membersLink.querySelector(".bg-accent")).not.toBeNull();
  });

  it("should call onNavigate when the link is followed", async () => {
    const handleNavigate = vi.fn();
    render(<AppNavItem module={MEMBERS_MODULE} placement="sheet" onNavigate={handleNavigate} />);

    await userEvent.click(screen.getByRole("link", { name: "Members" }));

    expect(handleNavigate).toHaveBeenCalledOnce();
  });
});
