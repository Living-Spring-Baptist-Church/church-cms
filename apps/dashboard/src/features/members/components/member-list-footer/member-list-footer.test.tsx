import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListQuery } from "@core/types/members.types";

import { MemberListFooter } from "./member-list-footer";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const MIDDLE_PAGE: MemberListQuery = { filters: EMPTY_MEMBER_LIST_FILTERS, page: 6, pageSize: 10 };

describe("MemberListFooter", () => {
  it("should show the range, the page size and the numbered pages under the list", () => {
    render(
      <MemberListFooter
        query={MIDDLE_PAGE}
        pageCount={12}
        summary="Showing 51 to 60 of 115 entries"
      />,
    );

    expect(screen.getByText("Showing 51 to 60 of 115 entries")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Per page" })).toHaveTextContent("10");
    const pages = screen.getByRole("navigation", { name: "Member list pages" });
    expect(within(pages).getByRole("link", { name: "Page 6" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(pages).getByRole("link", { name: "Page 12" })).toHaveAttribute(
      "href",
      "/members?page=12",
    );
    expect(within(pages).getByRole("link", { name: "Page 1" })).toHaveAttribute("href", "/members");
  });

  it("should mark gaps of skipped pages when there are many", () => {
    render(<MemberListFooter query={MIDDLE_PAGE} pageCount={12} summary="Showing" />);

    expect(screen.getAllByText("More pages")).toHaveLength(2);
    expect(screen.queryByRole("link", { name: "Page 3" })).not.toBeInTheDocument();
  });
});
