import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListPage, MemberListQuery } from "@core/types/members.types";
import { buildMemberListRow } from "@test/member-list-fakes";

import { MemberListResults } from "./member-list-results";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const FIRST_PAGE: MemberListQuery = { filters: EMPTY_MEMBER_LIST_FILTERS, page: 1, pageSize: 10 };
const SEARCH_FIRST_PAGE: MemberListQuery = {
  ...FIRST_PAGE,
  filters: { ...EMPTY_MEMBER_LIST_FILTERS, search: "nobody" },
};
const EMPTY_PAGE: MemberListPage = { rows: [], totalCount: 0 };

function pageOf(rowCount: number, totalCount: number): MemberListPage {
  const rows = Array.from({ length: rowCount }, (_unused, index) =>
    buildMemberListRow({ id: `member-${String(index)}` }),
  );
  return { rows, totalCount };
}

describe("MemberListResults", () => {
  it("should announce the range politely and show the table, the cards and the pages", () => {
    render(<MemberListResults query={FIRST_PAGE} page={pageOf(10, 41)} />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Showing 1 to 10 of 41 entries");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(10);
    const pages = screen.getByRole("navigation", { name: "Member list pages" });
    expect(within(pages).getByRole("link", { name: "Page 5" })).toHaveAttribute(
      "href",
      "/members?page=5",
    );
  });

  it("should show the same range on screen in the footer, hidden from screen readers to avoid a repeat", () => {
    render(<MemberListResults query={FIRST_PAGE} page={pageOf(10, 41)} />);

    const footerSummary = screen
      .getAllByText("Showing 1 to 10 of 41 entries")
      .find((element) => element.getAttribute("role") !== "status");
    expect(footerSummary).toHaveAttribute("aria-hidden", "true");
  });

  it("should count from the earlier pages and keep the filters and size in the page links", () => {
    render(
      <MemberListResults
        query={{ ...SEARCH_FIRST_PAGE, page: 2, pageSize: 20 }}
        page={pageOf(20, 45)}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Showing 21 to 40 of 45 entries");
    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/members?q=nobody&size=20",
    );
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/members?q=nobody&page=3&size=20",
    );
  });

  it("should keep the pages and the size choice when everything fits on one page", () => {
    render(<MemberListResults query={FIRST_PAGE} page={pageOf(3, 3)} />);

    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 to 3 of 3 entries");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Per page" })).toHaveTextContent("10");
  });

  it("should say no members match and offer to clear the search and filters, keeping the size", () => {
    render(<MemberListResults query={{ ...SEARCH_FIRST_PAGE, pageSize: 30 }} page={EMPTY_PAGE} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "No members match your search and filters.",
    );
    expect(screen.getByRole("link", { name: "Clear search and filters" })).toHaveAttribute(
      "href",
      "/members?size=30",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("should show the empty state without any range or pages", () => {
    render(<MemberListResults query={SEARCH_FIRST_PAGE} page={EMPTY_PAGE} />);

    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Per page" })).not.toBeInTheDocument();
  });

  it("should not offer to clear anything when nothing was searched or filtered", () => {
    render(<MemberListResults query={FIRST_PAGE} page={EMPTY_PAGE} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "There are no members for you to see yet.",
    );
    expect(
      screen.queryByRole("link", { name: "Clear search and filters" }),
    ).not.toBeInTheDocument();
  });
});
