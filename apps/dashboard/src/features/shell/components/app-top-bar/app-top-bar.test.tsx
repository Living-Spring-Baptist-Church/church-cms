import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppTopBar } from "./app-top-bar";

// The church mark is decorative (alt=""), and next/image needs the Next.js asset pipeline.
vi.mock("next/image", () => ({ default: () => null }));

const MORNING_IN_ACCRA = new Date("2026-12-01T08:00:00Z");
const EVENING_IN_ACCRA = new Date("2026-12-01T19:00:00Z");

describe("AppTopBar", () => {
  it("should greet the signed-in person by first name for the time of day", () => {
    render(<AppTopBar staffName="Demo Secretary" now={MORNING_IN_ACCRA} />);

    expect(screen.getByText("Good morning, Demo")).toBeInTheDocument();
  });

  it("should change the greeting in the evening and show the date", () => {
    render(<AppTopBar staffName="Demo Secretary" now={EVENING_IN_ACCRA} />);

    expect(screen.getByText("Good evening, Demo")).toBeInTheDocument();
    expect(screen.getByText(/1 December 2026/)).toBeInTheDocument();
  });

  it("should greet without a name when the name is blank", () => {
    render(<AppTopBar staffName="  " now={MORNING_IN_ACCRA} />);

    expect(screen.getByText("Good morning")).toBeInTheDocument();
  });

  it("should be the page banner, with no heading so each page keeps its own h1", () => {
    render(<AppTopBar staffName="Demo Secretary" now={MORNING_IN_ACCRA} />);

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("should show notifications as a disabled button explained as not available yet", () => {
    render(<AppTopBar staffName="Demo Secretary" now={MORNING_IN_ACCRA} />);

    const notifications = screen.getByRole("button", { name: "Notifications" });
    expect(notifications).toBeDisabled();
    expect(notifications).toHaveAccessibleDescription("Not available yet");
  });

  it("should link the avatar to account security and the church mark to home", () => {
    render(<AppTopBar staffName="Demo Secretary" now={MORNING_IN_ACCRA} />);

    expect(screen.getByRole("link", { name: "Account security" })).toHaveAttribute(
      "href",
      "/account/security",
    );
    expect(screen.getByRole("link", { name: "Living Spring Baptist Church home" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
