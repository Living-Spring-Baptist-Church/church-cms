import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppTopBar } from "./app-top-bar";

// The church mark is decorative (alt=""), and next/image needs the Next.js asset pipeline.
vi.mock("next/image", () => ({ default: () => null }));

const MORNING_IN_ACCRA = new Date("2026-12-01T08:00:00Z");
const EVENING_IN_ACCRA = new Date("2026-12-01T19:00:00Z");
const SECRETARY = ["secretary"] as const;
const ACCRA = "Africa/Accra";
const BRAND = { churchName: "Living Spring Baptist Church", logoUrl: null };
const RENAMED_BRAND = { churchName: "Grace Chapel", logoUrl: null };

describe("AppTopBar", () => {
  it("should greet and date in the configured time zone", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone="Asia/Dubai"
        brand={BRAND}
      />,
    );

    expect(screen.getByText("Good afternoon, Demo")).toBeInTheDocument();
  });

  it("should label the home link with the church name from the profile", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={RENAMED_BRAND}
      />,
    );

    expect(screen.getByRole("link", { name: "Grace Chapel home" })).toBeInTheDocument();
  });

  it("should greet the signed-in person by first name for the time of day", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.getByText("Good morning, Demo")).toBeInTheDocument();
  });

  it("should change the greeting in the evening and show the date", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={EVENING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.getByText("Good evening, Demo")).toBeInTheDocument();
    expect(screen.getByText(/1 December 2026/)).toBeInTheDocument();
  });

  it("should greet without a name when the name is blank", () => {
    render(
      <AppTopBar
        staffName="  "
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.getByText("Good morning")).toBeInTheDocument();
  });

  it("should be the page banner, with no heading so each page keeps its own h1", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("should show notifications as a disabled button explained as not available yet", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    const notifications = screen.getByRole("button", { name: "Notifications" });
    expect(notifications).toBeDisabled();
    expect(notifications).toHaveAccessibleDescription("Not available yet");
  });

  it("should link the account, named by the person, role and account security, and the church mark to home", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(
      screen.getByRole("link", { name: /^Demo Secretary\s*Secretary\s*Account security$/ }),
    ).toHaveAttribute("href", "/account/security");
    expect(screen.getByRole("link", { name: "Living Spring Baptist Church home" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("should show several roles as one line in the account link", () => {
    render(
      <AppTopBar
        staffName="Demo Pastor"
        roles={["pastor", "department_head"]}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.getByText("Pastor, Department head")).toHaveClass("truncate");
  });

  it("should leave out the role line when no roles are held", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={[]}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.queryByText("Secretary", { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Demo Secretary\s*Account security$/ })).toBeVisible();
  });

  it("should put the theme toggle before notifications and the account link", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    const controls = Array.from(screen.getByRole("banner").querySelectorAll("a, button")).map(
      (control) => control.getAttribute("aria-label") ?? control.getAttribute("href"),
    );
    expect(controls).toEqual([
      "Living Spring Baptist Church home",
      "Use dark theme",
      "Notifications",
      "/account/security",
    ]);
  });

  it("should use the navy sidebar colours and stay at the top", () => {
    render(
      <AppTopBar
        staffName="Demo Secretary"
        roles={SECRETARY}
        now={MORNING_IN_ACCRA}
        timeZone={ACCRA}
        brand={BRAND}
      />,
    );

    expect(screen.getByRole("banner")).toHaveClass(
      "sticky",
      "top-0",
      "min-h-header",
      "bg-sidebar",
      "text-sidebar-foreground",
      "border-sidebar-border",
      "px-4",
    );
  });
});
