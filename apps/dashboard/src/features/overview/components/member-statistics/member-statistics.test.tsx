import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createAppError } from "@core/errors/app-error";
import { EMPTY_CHART, ZERO_COUNTS, buildMemberStatistics } from "@test/overview-fakes";

import { MemberStatistics } from "./member-statistics";

const SECTION = { name: "Members" } as const;

describe("MemberStatistics", () => {
  it("should show the number cards and the three charts under a Members heading", () => {
    render(<MemberStatistics result={{ ok: true, data: buildMemberStatistics() }} />);

    expect(screen.getByRole("region", SECTION)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Members" })).toBeVisible();
    expect(screen.getByText("Total members")).toBeVisible();
    const chartTitles = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(chartTitles).toEqual(["Members per area", "Members per auxiliary", "Members by gender"]);
  });

  it("should show one plain note instead of zero cards when the role reads no one", () => {
    const statistics = buildMemberStatistics({
      counts: ZERO_COUNTS,
      charts: { area: EMPTY_CHART, department: EMPTY_CHART, gender: EMPTY_CHART },
    });
    render(<MemberStatistics result={{ ok: true, data: statistics }} />);

    expect(screen.getByText("There are no members or visitors you can see yet.")).toBeVisible();
    expect(screen.queryByText("Total members")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });

  it("should show the plain error message and a retry when the read failed", () => {
    const error = createAppError("network", "socket closed");
    render(<MemberStatistics result={{ ok: false, error }} />);

    expect(screen.getByRole("alert")).toHaveTextContent(error.message);
    expect(screen.queryByText("socket closed")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText("Total members")).not.toBeInTheDocument();
  });
});
