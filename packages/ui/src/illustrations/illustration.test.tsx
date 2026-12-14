import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Illustration, ILLUSTRATION_NAMES } from "./illustration";

describe("Illustration", () => {
  it("should offer the not found, error and empty drawings", () => {
    expect(ILLUSTRATION_NAMES).toEqual(["not-found", "error", "empty"]);
  });

  it.each(ILLUSTRATION_NAMES)("should draw %s as a decorative svg", (name) => {
    const { container } = render(<Illustration name={name} />);

    const drawing = container.querySelector("svg");
    expect(drawing).toHaveAttribute("aria-hidden", "true");
    expect(drawing).toHaveAttribute("focusable", "false");
    expect(drawing).toHaveAttribute("data-illustration", name);
    expect(drawing?.childElementCount).toBeGreaterThan(0);
  });

  it("should colour its lines with the foreground token so it follows the theme", () => {
    const { container } = render(<Illustration name="empty" />);

    expect(container.querySelector("svg")).toHaveClass("stroke-foreground");
  });

  it("should use the page width by default and the compact width when asked", () => {
    const { container, rerender } = render(<Illustration name="error" />);
    expect(container.querySelector("svg")).toHaveClass("w-illustration");

    rerender(<Illustration name="error" size="compact" />);
    expect(container.querySelector("svg")).toHaveClass("w-illustration-compact");
  });

  it("should merge a custom class name", () => {
    const { container } = render(<Illustration name="not-found" className="mx-auto" />);

    expect(container.querySelector("svg")).toHaveClass("mx-auto", "w-illustration");
  });
});
