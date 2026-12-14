import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import ErrorPage from "./error";
import GlobalError from "./global-error";

// A failure carrying backend wording, as a broken query might: none of it may reach the screen.
const RAW_DATABASE_MESSAGE = 'relation "members" violates row-level security policy';
const RAW_DIGEST = "1234567890";
const PLAIN_MESSAGE = "Something went wrong on our side. Try again in a moment.";

function buildRawError(): Error & { digest: string } {
  return Object.assign(new Error(RAW_DATABASE_MESSAGE), { digest: RAW_DIGEST });
}

describe("route error boundary (error.tsx)", () => {
  it("should show only the plain message and never the raw error when a page fails", () => {
    render(<ErrorPage error={buildRawError()} reset={vi.fn()} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(PLAIN_MESSAGE);
    expect(document.body).not.toHaveTextContent(RAW_DATABASE_MESSAGE);
    expect(document.body).not.toHaveTextContent(RAW_DIGEST);
  });

  it("should offer the Dashboard and call reset when Try again is pressed", async () => {
    const handleReset = vi.fn();
    render(<ErrorPage error={buildRawError()} reset={handleReset} />);

    expect(screen.getByRole("link", { name: "Go to Dashboard" })).toHaveAttribute("href", "/");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(handleReset).toHaveBeenCalledTimes(1);
  });
});

describe("root error boundary (global-error.tsx)", () => {
  it("should render a full document with the theme script, the plain message and both actions when the root layout fails", () => {
    const markup = renderToStaticMarkup(<GlobalError error={buildRawError()} reset={vi.fn()} />);

    expect(markup).toMatch(/^<html lang="en">/);
    expect(markup).toContain("<script>");
    expect(markup).toContain('id="main-content"');
    expect(markup).toContain(PLAIN_MESSAGE);
    expect(markup).toContain("Go to Dashboard");
    expect(markup).toContain("Try again");
    expect(markup).toContain('data-illustration="error"');
    expect(markup).not.toContain(RAW_DATABASE_MESSAGE);
    expect(markup).not.toContain(RAW_DIGEST);
  });
});
