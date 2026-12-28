import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HeroBanner } from "./hero-banner";

describe("HeroBanner", () => {
  it("should render the church heading and featured quote when present", () => {
    render(
      <HeroBanner
        churchName="Living Spring Baptist Church"
        quote={{
          id: "q1",
          source: "Psalm 23:1",
          body: "The Lord is my shepherd; I shall not want.",
          publishAt: "2026-09-28T00:00:00Z",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Living Spring Baptist Church" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Quote of the week")).toBeInTheDocument();
    expect(screen.getByText("The Lord is my shepherd; I shall not want.")).toBeInTheDocument();
    expect(screen.getByText("Psalm 23:1")).toBeInTheDocument();
  });

  it("should omit the quote card when no quote is published", () => {
    render(<HeroBanner churchName="Living Spring Baptist Church" quote={null} />);

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Quote of the week")).not.toBeInTheDocument();
  });
});
