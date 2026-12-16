import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MemberStatisticsSkeleton } from "./member-statistics-skeleton";

describe("MemberStatisticsSkeleton", () => {
  it("should mirror the five number cards and the three charts", () => {
    const { container } = render(<MemberStatisticsSkeleton />);

    const lists = container.querySelectorAll("ul");
    expect(lists).toHaveLength(2);
    expect(lists[0]?.children).toHaveLength(5);
    expect(lists[1]?.children).toHaveLength(3);
  });

  it("should hide the placeholders from screen readers", () => {
    const { container } = render(<MemberStatisticsSkeleton />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
  });
});
