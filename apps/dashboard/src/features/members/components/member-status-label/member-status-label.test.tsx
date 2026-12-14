import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MemberStatusLabel } from "./member-status-label";

describe("MemberStatusLabel", () => {
  it("should show an active member as plain text, without a badge", () => {
    const { container } = render(<MemberStatusLabel status="active" isArchived={false} />);

    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(container.querySelector("[data-slot='badge']")).toBeNull();
  });

  it.each([
    ["visitor", "Visitor"],
    ["inactive", "Inactive"],
    ["transferred", "Transferred"],
    ["deceased", "Deceased"],
  ] as const)("should show %s as a badge so it stands out", (status, label) => {
    render(<MemberStatusLabel status={status} isArchived={false} />);

    expect(screen.getByText(label)).toHaveAttribute("data-slot", "badge");
  });

  it("should add an Archived badge to an archived record", () => {
    render(<MemberStatusLabel status="transferred" isArchived />);

    expect(screen.getByText("Transferred")).toBeInTheDocument();
    expect(screen.getByText("Archived")).toHaveAttribute("data-slot", "badge");
  });
});
