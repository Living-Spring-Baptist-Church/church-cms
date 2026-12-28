import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Icon, ICON_NAMES } from "./icon";

describe("Icon", () => {
  it.each(ICON_NAMES)("should render %s as a decorative svg", (name) => {
    const { container } = render(<Icon name={name} />);

    const icon = container.querySelector("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveClass("size-4");
  });

  it("should offer the navigation and shell icons", () => {
    expect(ICON_NAMES).toEqual(expect.arrayContaining(["house", "bell", "ellipsis", "x"]));
  });

  it("should offer the theme toggle and account menu icons", () => {
    expect(ICON_NAMES).toEqual(expect.arrayContaining(["moon", "sun", "chevron-down"]));
  });

  it("should offer the minus and plus stepper icons", () => {
    expect(ICON_NAMES).toEqual(expect.arrayContaining(["minus", "plus"]));
  });

  it("should offer the public site clock, map pin and quote icons", () => {
    expect(ICON_NAMES).toEqual(expect.arrayContaining(["clock", "map-pin", "quote"]));
  });

  it("should merge a custom class name", () => {
    const { container } = render(<Icon name="check" className="size-6 text-success" />);

    expect(container.querySelector("svg")).toHaveClass("size-6", "text-success");
  });
});
