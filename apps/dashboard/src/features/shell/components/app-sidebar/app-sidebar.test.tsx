import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { NavigationModule } from "@core/types/navigation.types";

import { AppSidebar } from "./app-sidebar";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
// The church mark is decorative (alt=""), and next/image needs the Next.js asset pipeline.
vi.mock("next/image", () => ({ default: () => null }));

const MODULES: readonly NavigationModule[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/",
    icon: "house",
    isAvailable: true,
    allowedRoles: ["usher"],
  },
];

const BRAND = { churchName: "Living Spring Baptist Church", logoUrl: null };

function renderSidebar() {
  return render(<AppSidebar modules={MODULES} signOut={vi.fn(async () => {})} brand={BRAND} />);
}

describe("AppSidebar", () => {
  it("should show the church name linked to the home page", () => {
    renderSidebar();

    const homeLink = screen.getByRole("link", { name: "Living Spring Baptist Church home" });
    expect(homeLink).toHaveAttribute("href", "/");
    expect(homeLink).toHaveTextContent("Living Spring Baptist Church");
  });

  it("should hold the main navigation and sign out, with no account security link", () => {
    renderSidebar();

    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(within(sidebar).getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(within(sidebar).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("link", { name: /Account security/ }),
    ).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole("navigation", { name: "Account" })).not.toBeInTheDocument();
  });

  it("should stay hidden on phones and fixed to the left from tablet width", () => {
    renderSidebar();

    expect(screen.getByRole("complementary", { name: "Sidebar" })).toHaveClass(
      "hidden",
      "md:fixed",
      "md:flex",
      "bg-sidebar",
    );
  });
});
