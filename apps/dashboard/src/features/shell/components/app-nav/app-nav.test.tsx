import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { NavigationModule } from "@core/types/navigation.types";

import { AppNav } from "./app-nav";

const mocks = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

const MODULES: readonly NavigationModule[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    icon: "house",
    isAvailable: true,
    allowedRoles: ["usher"],
  },
  {
    id: "members",
    label: "Members",
    href: "/members",
    icon: "users",
    isAvailable: false,
    allowedRoles: ["usher"],
  },
];

beforeEach(() => {
  mocks.pathname = "/";
});

describe("AppNav", () => {
  it("should label the navigation as the main navigation", () => {
    render(<AppNav modules={MODULES} />);

    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });

  it("should scroll on its own with the thin navy sidebar scrollbar", () => {
    render(<AppNav modules={MODULES} />);

    expect(screen.getByRole("navigation", { name: "Main" })).toHaveClass(
      "overflow-y-auto",
      "scrollbar-sidebar",
    );
  });

  it("should render one list item per module, in order", () => {
    render(<AppNav modules={MODULES} />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["Overview", "MembersNot available yet"]);
  });

  it("should link a built module to its route and mark it current", () => {
    render(<AppNav modules={MODULES} />);

    const overviewLink = screen.getByRole("link", { name: "Overview" });
    expect(overviewLink).toHaveAttribute("href", "/");
    expect(overviewLink).toHaveAttribute("aria-current", "page");
  });

  it("should show an unbuilt module as text with a note, not as a link", () => {
    render(<AppNav modules={MODULES} />);

    expect(screen.queryByRole("link", { name: /Members/ })).not.toBeInTheDocument();
    expect(screen.getByText("Not available yet")).toBeInTheDocument();
  });

  it("should render no link when the user may use no module", () => {
    render(<AppNav modules={[]} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
