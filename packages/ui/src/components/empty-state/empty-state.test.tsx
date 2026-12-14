import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmptyState } from "./empty-state";

function emptyStateRoot(container: HTMLElement) {
  return container.querySelector("[data-slot='empty-state']");
}

describe("EmptyState", () => {
  it("should show the message as plain text", () => {
    render(<EmptyState message="No services have been recorded yet." />);

    expect(screen.getByText("No services have been recorded yet.")).toBeInTheDocument();
  });

  it("should render the next action when one is given", () => {
    render(
      <EmptyState message="No members yet.">
        <a href="/members/new">Add the first member</a>
      </EmptyState>,
    );

    expect(screen.getByRole("link", { name: "Add the first member" })).toBeInTheDocument();
  });

  it("should render without a next action or illustration", () => {
    const { container } = render(<EmptyState message="Nothing to show." />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeInTheDocument();
  });

  it("should draw the illustration it is given as decoration", () => {
    const { container } = render(<EmptyState illustration="empty" message="Nothing here." />);

    const drawing = container.querySelector("svg");
    expect(drawing).toHaveAttribute("data-illustration", "empty");
    expect(drawing).toHaveAttribute("aria-hidden", "true");
  });

  it("should present itself as a bordered card by default", () => {
    const { container } = render(<EmptyState message="Nothing here." />);

    expect(emptyStateRoot(container)).toHaveClass("border", "bg-card", "text-center");
  });

  it("should use the dashed compact look inside another card", () => {
    const { container } = render(<EmptyState variant="compact" message="Nothing here." />);

    expect(emptyStateRoot(container)).toHaveClass("border-dashed");
    expect(emptyStateRoot(container)).not.toHaveClass("bg-card");
  });
});
