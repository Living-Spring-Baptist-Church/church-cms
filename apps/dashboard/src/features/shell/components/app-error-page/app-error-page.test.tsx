import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AppErrorPage } from "./app-error-page";

describe("AppErrorPage", () => {
  it("should show the plain heading and message with the error illustration", () => {
    const { container } = render(<AppErrorPage onRetry={vi.fn()} />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Something went wrong on our side. Try again in a moment.",
    );
    expect(container.querySelector("svg")).toHaveAttribute("data-illustration", "error");
  });

  it("should link to the Dashboard before the retry button", () => {
    const { container } = render(<AppErrorPage onRetry={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Go to Dashboard" })).toHaveAttribute("href", "/");
    const actionNames = Array.from(container.querySelectorAll("a, button")).map(
      (action) => action.textContent,
    );
    expect(actionNames).toEqual(["Go to Dashboard", "Try again"]);
  });

  it("should try again when the retry button is pressed", async () => {
    const handleRetry = vi.fn();
    render(<AppErrorPage onRetry={handleRetry} />);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});
