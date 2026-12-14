import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { NavigationModule, TabBarModules } from "@core/types/navigation.types";

import { AppTabBar } from "./app-tab-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

function buildModule(id: string, label: string, isAvailable = false): NavigationModule {
  return { id, label, href: `/${id}`, icon: "house", isAvailable, allowedRoles: ["secretary"] };
}

const MODULES: TabBarModules = {
  primary: [
    { ...buildModule("dashboard", "Dashboard", true), href: "/" },
    buildModule("members", "Members"),
    buildModule("groups", "Groups"),
    buildModule("attendance", "Attendance"),
  ],
  overflow: [buildModule("events", "Events"), buildModule("forms", "Forms")],
};

function renderTabBar(modules: TabBarModules = MODULES) {
  return render(<AppTabBar modules={modules} signOut={vi.fn(async () => {})} />);
}

function moreDialog(): HTMLDialogElement {
  const dialog = screen.getByRole("dialog", { hidden: true });
  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The More sheet is not a dialog element");
  }
  return dialog;
}

describe("AppTabBar", () => {
  it("should list the primary modules then a More button in the main navigation", () => {
    renderTabBar();

    const navigation = screen.getByRole("navigation", { name: "Main" });
    const items = within(navigation).getAllByRole("listitem");
    expect(items).toHaveLength(MODULES.primary.length + 1);
    expect(within(navigation).getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(navigation).getByRole("button", { name: "More" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("should keep the More sheet closed until More is pressed", () => {
    renderTabBar();

    expect(moreDialog().open).toBe(false);
  });

  it("should open the More sheet with the other modules and sign out when More is pressed", async () => {
    renderTabBar();

    await userEvent.click(screen.getByRole("button", { name: "More" }));

    const sheet = screen.getByRole("dialog", { name: "More" });
    const moreModules = within(sheet).getByRole("navigation", { name: "More modules" });
    expect(within(moreModules).getByText("Events")).toBeInTheDocument();
    expect(within(moreModules).getByText("Forms")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(within(sheet).queryByRole("link", { name: /Account security/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More", expanded: true })).toBeInTheDocument();
  });

  it("should close the sheet and return focus to More when a module link is followed", async () => {
    renderTabBar({ ...MODULES, overflow: [buildModule("events", "Events", true)] });
    const moreButton = screen.getByRole("button", { name: "More" });
    await userEvent.click(moreButton);

    await userEvent.click(screen.getByRole("link", { name: "Events" }));

    expect(moreDialog().open).toBe(false);
    expect(moreButton).toHaveFocus();
  });

  it("should leave out the module list when every module fits in the tab bar", async () => {
    renderTabBar({ primary: MODULES.primary.slice(0, 2), overflow: [] });

    await userEvent.click(screen.getByRole("button", { name: "More" }));

    expect(screen.queryByRole("navigation", { name: "More modules" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
