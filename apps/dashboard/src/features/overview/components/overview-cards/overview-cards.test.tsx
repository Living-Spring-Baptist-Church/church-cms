import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildMemberStatistics } from "@test/overview-fakes";

import { OverviewCards } from "./overview-cards";

const ATTENDANCE_HEADING = { level: 2, name: "Last Sunday's attendance" } as const;
const MEMBERS_HEADING = { level: 2, name: "Members" } as const;
const NO_CARDS_NOTE = "No figures are shown for your roles yet.";
const MEMBER_STATISTICS = { ok: true, data: buildMemberStatistics() } as const;

describe("OverviewCards", () => {
  it("should show the member statistics before attendance when the role may see both", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{
          memberStatistics: MEMBER_STATISTICS,
          lastSundayAttendance: { ok: true, data: null },
          overdueFollowUps: null,
        }}
      />,
    );

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(["Members", "Last Sunday's attendance"]);
    expect(screen.queryByText(NO_CARDS_NOTE)).not.toBeInTheDocument();
  });

  it("should show only the attendance card for a role that reads no member", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{
          memberStatistics: null,
          lastSundayAttendance: { ok: true, data: null },
          overdueFollowUps: null,
        }}
      />,
    );

    expect(screen.getByRole("heading", ATTENDANCE_HEADING)).toBeInTheDocument();
    expect(screen.queryByRole("heading", MEMBERS_HEADING)).not.toBeInTheDocument();
    expect(screen.queryByText("Total members")).not.toBeInTheDocument();
  });

  it("should show only the member statistics for a role that may not see attendance", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{
          memberStatistics: MEMBER_STATISTICS,
          lastSundayAttendance: null,
          overdueFollowUps: null,
        }}
      />,
    );

    expect(screen.getByRole("heading", MEMBERS_HEADING)).toBeInTheDocument();
    expect(screen.queryByRole("heading", ATTENDANCE_HEADING)).not.toBeInTheDocument();
    expect(screen.queryByText(NO_CARDS_NOTE)).not.toBeInTheDocument();
  });

  it("should never show a second new visitor figure beside the first-time visitors card", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{
          memberStatistics: MEMBER_STATISTICS,
          lastSundayAttendance: { ok: true, data: null },
          overdueFollowUps: null,
        }}
      />,
    );

    expect(screen.queryByText("New visitors this month")).not.toBeInTheDocument();
    expect(screen.getAllByText("First-time visitors this month")).toHaveLength(1);
  });

  it("should show a plain note and no card when the role may see no figures", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{ memberStatistics: null, lastSundayAttendance: null, overdueFollowUps: null }}
      />,
    );

    expect(screen.getByText(NO_CARDS_NOTE)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
  });

  it("should show the overdue follow-ups count after attendance, linking to the overdue list", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{
          memberStatistics: null,
          lastSundayAttendance: { ok: true, data: null },
          overdueFollowUps: { ok: true, data: 3 },
        }}
      />,
    );

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(["Last Sunday's attendance", "Overdue follow-ups"]);
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See overdue follow-ups" })).toHaveAttribute(
      "href",
      "/follow-ups?status=overdue",
    );
  });

  it("should show a plain error with a retry when the overdue count fails", () => {
    render(
      <OverviewCards
        timeZone="Africa/Accra"
        overview={{
          memberStatistics: null,
          lastSundayAttendance: null,
          overdueFollowUps: {
            ok: false,
            error: { code: "network", message: "Check your connection.", technicalDetail: "x" },
          },
        }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Check your connection.");
    expect(screen.getByRole("link", { name: "Try again" })).toBeInTheDocument();
  });
});
