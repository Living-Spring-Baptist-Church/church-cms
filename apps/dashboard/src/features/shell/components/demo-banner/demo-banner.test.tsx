import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DemoBanner } from "./demo-banner";

describe("DemoBanner", () => {
  it("should show the demo fake data notice as a status message", () => {
    render(<DemoBanner />);

    expect(screen.getByRole("status")).toHaveTextContent("Demo \u2013 fake data only");
  });

  it("should render as a named complementary landmark without adding a second banner", () => {
    render(<DemoBanner />);

    expect(screen.getByRole("complementary", { name: "Demo environment" })).toBeInTheDocument();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("should include a decorative icon alongside the text so meaning does not rest on colour alone", () => {
    const { container } = render(<DemoBanner />);

    const icon = container.querySelector('[data-slot="icon"]');
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });
});
