import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FollowUpFilterNav } from "./follow-up-filter-nav";

describe("FollowUpFilterNav", () => {
  it("should link every filter and mark the current one", () => {
    render(<FollowUpFilterNav currentFilter="overdue" />);

    const overdue = screen.getByRole("link", { name: "Overdue" });
    expect(overdue).toHaveAttribute("aria-current", "page");
    expect(overdue).toHaveAttribute("href", "/follow-ups?status=overdue");
    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("href", "/follow-ups");
    expect(screen.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");
  });
});
