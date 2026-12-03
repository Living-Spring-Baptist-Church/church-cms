import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StaffAvatar } from "./staff-avatar";

describe("StaffAvatar", () => {
  it("should show the initials of the first and last names", () => {
    const { container } = render(<StaffAvatar staffName="Demo Department Head" />);

    expect(container.textContent).toBe("DH");
  });

  it("should hide itself from screen readers, because the name is given in text elsewhere", () => {
    const { container } = render(<StaffAvatar staffName="Demo Usher" />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("should merge a custom class name", () => {
    const { container } = render(<StaffAvatar staffName="Demo Usher" className="size-11" />);

    expect(container.firstElementChild).toHaveClass("size-11", "bg-brand");
  });
});
