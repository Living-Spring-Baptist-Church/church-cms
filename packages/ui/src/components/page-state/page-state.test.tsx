import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PageState } from "./page-state";

describe("PageState", () => {
  it("should name the centred section after its level one heading", () => {
    render(<PageState title="Page not found" message="It may have moved." />);

    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Page not found" })).toHaveClass("text-center");
    expect(screen.getByText("It may have moved.")).toBeInTheDocument();
  });

  it("should use the heading level it is given", () => {
    render(<PageState title="Nothing here" titleAs="h2" message="Plain text." />);

    expect(screen.getByRole("heading", { level: 2, name: "Nothing here" })).toBeInTheDocument();
  });

  it("should keep the message quiet unless it is an alert", () => {
    const { rerender } = render(<PageState title="Oops" message="Failed." />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(<PageState title="Oops" message="Failed." isAlert />);
    expect(screen.getByRole("alert")).toHaveTextContent("Failed.");
  });

  it("should draw the illustration it is given as decoration, and none otherwise", () => {
    const { container, rerender } = render(<PageState title="Oops" message="Failed." />);
    expect(container.querySelector("svg")).not.toBeInTheDocument();

    rerender(<PageState title="Oops" message="Failed." illustration="not-found" />);
    expect(container.querySelector("svg")).toHaveAttribute("data-illustration", "not-found");
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("should render the actions in the order they are given", () => {
    const { container } = render(
      <PageState title="Oops" message="Failed.">
        <button type="button">Go back</button>
        <a href="/">Home</a>
      </PageState>,
    );

    const actionNames = Array.from(container.querySelectorAll("a, button")).map(
      (action) => action.textContent,
    );
    expect(actionNames).toEqual(["Go back", "Home"]);
  });
});
