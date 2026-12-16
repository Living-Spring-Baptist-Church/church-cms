import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FAKE_COUNTS, ZERO_COUNTS } from "@test/overview-fakes";

import { MemberStatCards } from "./member-stat-cards";

function cardFor(label: string): HTMLElement {
  const card = screen.getAllByRole("listitem").find((item) => item.textContent.includes(label));
  if (card === undefined) {
    throw new Error(`No card labelled ${label}`);
  }
  return card;
}

describe("MemberStatCards", () => {
  it("should show the five cards in the owner's order as a list", () => {
    render(<MemberStatCards counts={FAKE_COUNTS} monthStartsOn="2026-12-01" />);

    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(5);
    expect(cards.at(0)).toHaveTextContent(/^Total members/);
    expect(cards.at(-1)).toHaveTextContent(/^First-time visitors this month/);
    expect(cardFor("Total members")).toHaveTextContent("1,284");
    expect(cardFor("Active members")).toHaveTextContent("1,100");
    expect(cardFor("Visitors")).toHaveTextContent("37");
    expect(cardFor("New members this month")).toHaveTextContent("6");
    expect(cardFor("First-time visitors this month")).toHaveTextContent("9");
  });

  it("should explain who the total and the visitors count", () => {
    render(<MemberStatCards counts={FAKE_COUNTS} monthStartsOn="2026-12-01" />);

    expect(within(cardFor("Total members")).getByText("Active and inactive")).toBeInTheDocument();
    expect(within(cardFor("Visitors")).getByText("Not counted as members")).toBeInTheDocument();
  });

  it("should name the counted month under the two monthly cards", () => {
    render(<MemberStatCards counts={FAKE_COUNTS} monthStartsOn="2026-12-01" />);

    expect(screen.getAllByText("December 2026")).toHaveLength(2);
    expect(within(cardFor("New members this month")).getByText("December 2026")).toBeVisible();
  });

  it("should leave out the month when the API did not send it", () => {
    render(<MemberStatCards counts={FAKE_COUNTS} monthStartsOn={null} />);

    expect(screen.queryByText(/2026/)).not.toBeInTheDocument();
  });

  it("should show zero as a real count", () => {
    render(<MemberStatCards counts={ZERO_COUNTS} monthStartsOn="2026-12-01" />);

    expect(within(cardFor("Total members")).getByText("0")).toBeInTheDocument();
  });
});
