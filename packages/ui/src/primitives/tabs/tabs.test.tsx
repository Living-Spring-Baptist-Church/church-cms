import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Tabs } from "./tabs";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "contact", label: "Contact" },
  { id: "notes", label: "Notes" },
] as const;

function renderTabs(onSelectTab = vi.fn(), isPending = false) {
  render(
    <Tabs
      tabs={TABS}
      selectedTabId="contact"
      onSelectTab={onSelectTab}
      label="Profile sections"
      isPending={isPending}
    >
      <p>Contact content</p>
    </Tabs>,
  );
  return onSelectTab;
}

describe("Tabs", () => {
  it("should render a named tab list with the selected tab and its panel", () => {
    renderTabs();

    expect(screen.getByRole("tablist", { name: "Profile sections" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Contact" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tabpanel", { name: "Contact" })).toHaveTextContent("Contact content");
  });

  it("should keep only the selected tab in the tab order", () => {
    renderTabs();

    expect(screen.getByRole("tab", { name: "Contact" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveAttribute("tabindex", "-1");
  });

  it("should select a tab on click", async () => {
    const onSelectTab = renderTabs();

    await userEvent.click(screen.getByRole("tab", { name: "Notes" }));

    expect(onSelectTab).toHaveBeenCalledWith("notes");
  });

  it("should not select the tab that is already selected", async () => {
    const onSelectTab = renderTabs();

    await userEvent.click(screen.getByRole("tab", { name: "Contact" }));

    expect(onSelectTab).not.toHaveBeenCalled();
  });

  it("should move focus with the arrow keys, wrapping, and with Home and End", async () => {
    const onSelectTab = renderTabs();
    screen.getByRole("tab", { name: "Contact" }).focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus();
    expect(onSelectTab).not.toHaveBeenCalled();
  });

  it("should activate the focused tab with Enter", async () => {
    const onSelectTab = renderTabs();
    screen.getByRole("tab", { name: "Contact" }).focus();

    await userEvent.keyboard("{ArrowLeft}{Enter}");

    expect(onSelectTab).toHaveBeenCalledWith("overview");
  });

  it("should ignore other keys", async () => {
    renderTabs();
    screen.getByRole("tab", { name: "Contact" }).focus();

    await userEvent.keyboard("{ArrowDown}");

    expect(screen.getByRole("tab", { name: "Contact" })).toHaveFocus();
  });

  it("should mark the panel busy while pending", () => {
    renderTabs(vi.fn(), true);

    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-busy", "true");
  });
});
