import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MEMBER_CHARTS } from "@core/data/overview.data";
import { EMPTY_CHART, FAKE_AREA_CHART, buildBar } from "@test/overview-fakes";

import { MemberGroupChart } from "./member-group-chart";

function barsOf(list: HTMLElement): HTMLElement[] {
  return Array.from(list.querySelectorAll<HTMLElement>('[data-slot="chart-bar"]'));
}

describe("MemberGroupChart", () => {
  it("should title the chart as a level three heading and name its list after it", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.area} chart={FAKE_AREA_CHART} />);

    expect(screen.getByRole("heading", { level: 3, name: "Members per area" })).toBeVisible();
    expect(screen.getByRole("list", { name: "Members per area" })).toBeInTheDocument();
  });

  it("should list every group with its name and count as text, in the given order", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.area} chart={FAKE_AREA_CHART} />);

    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "North Demo Area40",
      "East Demo Area20",
      "No area4",
    ]);
  });

  it("should size each bar from its width and hide the bars from screen readers", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.area} chart={FAKE_AREA_CHART} />);

    const bars = barsOf(screen.getByRole("list"));
    expect(bars.map((bar) => bar.style.width)).toEqual(["100%", "50%", "10%"]);
    expect(bars.at(0)?.parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("should draw named groups in the brand hue and the unassigned group in quiet grey", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.area} chart={FAKE_AREA_CHART} />);

    const bars = barsOf(screen.getByRole("list"));
    expect(bars.at(0)).toHaveClass("bg-chart-bar");
    expect(bars.at(-1)).toHaveClass("bg-chart-bar-recessive");
    expect(
      within(screen.getAllByRole("listitem").at(-1) ?? document.body).getByText("No area"),
    ).toHaveClass("text-muted-foreground");
  });

  it("should draw the folded Other bar in quiet grey", () => {
    const chart = {
      bars: [
        buildBar(),
        buildBar({ key: "other", label: "Other groups (3)", kind: "other" as const }),
      ],
      isPartial: false,
    };
    render(<MemberGroupChart config={MEMBER_CHARTS.area} chart={chart} />);

    expect(barsOf(screen.getByRole("list")).at(-1)).toHaveClass("bg-chart-bar-recessive");
  });

  it("should say that a person in two auxiliaries counts in both", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.department} chart={FAKE_AREA_CHART} />);

    expect(
      screen.getByText("A person in more than one auxiliary is counted in each."),
    ).toBeVisible();
  });

  it("should show no note on a chart without one", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.gender} chart={FAKE_AREA_CHART} />);

    expect(screen.queryByText(/counted in each/)).not.toBeInTheDocument();
  });

  it("should show the compact empty state when the chart has no groups", () => {
    render(<MemberGroupChart config={MEMBER_CHARTS.gender} chart={EMPTY_CHART} />);

    expect(screen.getByText("No members to show here yet.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("should say that the smallest groups are missing when the chart is partial", () => {
    render(
      <MemberGroupChart
        config={MEMBER_CHARTS.area}
        chart={{ ...FAKE_AREA_CHART, isPartial: true }}
      />,
    );

    expect(screen.getByText("Some of the smallest groups are not included.")).toBeVisible();
  });

  it("should show large counts with a thousands separator", () => {
    const chart = { bars: [buildBar({ memberCount: 1284 })], isPartial: false };
    render(<MemberGroupChart config={MEMBER_CHARTS.area} chart={chart} />);

    expect(screen.getByText("1,284")).toBeVisible();
  });
});
