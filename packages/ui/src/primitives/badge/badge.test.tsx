import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./badge";

describe("Badge", () => {
  it("should show its text with the secondary look by default", () => {
    render(<Badge>Visitor</Badge>);

    expect(screen.getByText("Visitor")).toHaveClass("bg-secondary");
  });

  it.each([
    ["info", "bg-info-surface"],
    ["outline", "border-border"],
  ] as const)("should apply the %s variant", (variant, expectedClass) => {
    render(<Badge variant={variant}>Archived</Badge>);

    expect(screen.getByText("Archived")).toHaveClass(expectedClass);
  });

  it("should merge a custom class name", () => {
    render(<Badge className="ml-2">Inactive</Badge>);

    expect(screen.getByText("Inactive")).toHaveClass("ml-2");
  });
});
