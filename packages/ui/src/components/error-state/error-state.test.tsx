import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ErrorState } from "./error-state";

describe("ErrorState", () => {
  it("should show the title and announce the message", () => {
    render(
      <ErrorState
        title="Something went wrong"
        message="Try again."
        retryLabel="Retry"
        onRetry={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Try again.");
  });

  it("should call onRetry when the retry button is pressed", async () => {
    const handleRetry = vi.fn();
    render(<ErrorState title="Oops" message="Failed." retryLabel="Retry" onRetry={handleRetry} />);

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it("should render extra actions next to the retry button", () => {
    render(
      <ErrorState title="Oops" message="Failed." retryLabel="Retry" onRetry={vi.fn()}>
        <a href="/">Home</a>
      </ErrorState>,
    );

    expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
  });

  it("should name the section after its title", () => {
    render(<ErrorState title="Oops" message="Failed." retryLabel="Retry" onRetry={vi.fn()} />);

    expect(screen.getByRole("region", { name: "Oops" })).toBeInTheDocument();
  });

  it("should use the heading level it is given when it sits inside a page", () => {
    render(
      <ErrorState
        title="The list could not load"
        message="Failed."
        retryLabel="Retry"
        onRetry={vi.fn()}
        titleAs="h2"
      />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "The list could not load" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("should centre a whole page error with the illustration and a plain message", () => {
    const { container } = render(
      <ErrorState
        variant="page"
        illustration="error"
        title="Something went wrong"
        message="Try again in a moment."
        retryLabel="Try again"
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole("region", { name: "Something went wrong" })).toHaveClass("text-center");
    expect(container.querySelector("svg")).toHaveAttribute("data-illustration", "error");
    expect(screen.getByRole("alert")).toHaveTextContent("Try again in a moment.");
  });

  it("should put the extra actions before retry on a page error so retry ends the row", () => {
    const { container } = render(
      <ErrorState
        variant="page"
        title="Oops"
        message="Failed."
        retryLabel="Retry"
        onRetry={vi.fn()}
      >
        <a href="/">Home</a>
      </ErrorState>,
    );

    const actionNames = Array.from(container.querySelectorAll("a, button")).map(
      (action) => action.textContent,
    );
    expect(actionNames).toEqual(["Home", "Retry"]);
  });

  it("should draw no illustration on a page error that does not ask for one", () => {
    const { container } = render(
      <ErrorState variant="page" title="Oops" message="Failed." retryLabel="Retry" retryHref="/" />,
    );

    expect(container.querySelector("svg")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Retry" })).toHaveAttribute("href", "/");
  });

  it("should refuse an illustration on the section variant", () => {
    const { container } = render(
      // @ts-expect-error: only the page variant draws an illustration.
      <ErrorState
        illustration="error"
        title="Oops"
        message="Failed."
        retryLabel="Retry"
        onRetry={vi.fn()}
      />,
    );

    expect(container.querySelector("svg[data-slot='illustration']")).not.toBeInTheDocument();
  });

  it("should retry with a link to the given address when no callback is passed", () => {
    render(
      <ErrorState
        title="Oops"
        message="Failed."
        retryLabel="Try again"
        retryHref="/members?q=ama"
      />,
    );

    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
      "href",
      "/members?q=ama",
    );
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });
});
