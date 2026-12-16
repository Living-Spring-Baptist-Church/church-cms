import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildMemberProfile } from "@test/member-profile-fakes";

import { MemberAttendanceList } from "./member-attendance-list";

describe("MemberAttendanceList", () => {
  it("should list recent check-ins in a table", () => {
    render(
      <MemberAttendanceList
        timeZone="Africa/Accra"
        attendance={buildMemberProfile().recentAttendance}
      />,
    );

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Sunday service" })).toBeInTheDocument();
  });

  it("should name an unavailable service and show the empty state with no check-ins", () => {
    const { rerender } = render(
      <MemberAttendanceList
        timeZone="Africa/Accra"
        attendance={[{ id: "c1", checkedInAt: "2026-12-13T08:05:00Z", serviceName: null }]}
      />,
    );
    expect(screen.getByText("Service not available")).toBeInTheDocument();

    rerender(<MemberAttendanceList timeZone="Africa/Accra" attendance={[]} />);
    expect(screen.getByText("No attendance recorded yet.")).toBeInTheDocument();
  });
});
