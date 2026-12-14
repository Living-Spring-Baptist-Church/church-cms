import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MemberListPagination } from "./member-list-pagination";

describe("MemberListPagination", () => {
  it("should show nothing when everything fits on one page", () => {
    render(<MemberListPagination previousHref={null} nextHref={null} />);

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("should offer Next and show Previous as unavailable on the first page", () => {
    render(<MemberListPagination previousHref={null} nextHref="/members?after=one" />);

    const navigation = screen.getByRole("navigation", { name: "Member list pages" });
    expect(navigation).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/members?after=one",
    );
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Previous" })).not.toBeInTheDocument();
  });

  it("should offer Previous and show Next as unavailable on the last page", () => {
    render(<MemberListPagination previousHref="/members" nextHref={null} />);

    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/members");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
