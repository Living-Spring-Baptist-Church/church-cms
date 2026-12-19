import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ContentStatusBadge } from "./content-status-badge";

describe("ContentStatusBadge", () => {
  it.each([
    ["draft", "Draft"],
    ["in_review", "In review"],
    ["approved", "Approved"],
    ["published", "Published"],
    ["scheduled", "Scheduled"],
    ["archived", "Archived"],
  ] as const)("should show %s as %s", (state, label) => {
    render(<ContentStatusBadge state={state} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
