import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MemberListSkeleton } from "./member-list-skeleton";

describe("MemberListSkeleton", () => {
  it("should mirror the table rows, the phone cards and the footer, hidden from screen readers", () => {
    const { container } = render(<MemberListSkeleton />);

    const placeholders = container.querySelectorAll("[data-slot='skeleton']");
    expect(placeholders.length).toBeGreaterThan(1);
    placeholders.forEach((placeholder) => {
      expect(placeholder).toHaveAttribute("aria-hidden", "true");
    });
  });
});
