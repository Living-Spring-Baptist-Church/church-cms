import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListPage, MemberListQuery } from "@core/types/members.types";
import { buildMemberListRow } from "@test/member-list-fakes";

import { MemberListResults } from "./member-list-results";

const FIRST_PAGE: MemberListQuery = { filters: EMPTY_MEMBER_LIST_FILTERS, cursors: [] };
const SEARCH_FIRST_PAGE: MemberListQuery = {
  filters: { ...EMPTY_MEMBER_LIST_FILTERS, search: "nobody" },
  cursors: [],
};
const EMPTY_PAGE: MemberListPage = { rows: [], hasNextPage: false, endCursor: null };

function pageOf(rowCount: number, hasNextPage: boolean): MemberListPage {
  const rows = Array.from({ length: rowCount }, (_unused, index) =>
    buildMemberListRow({ id: `member-${String(index)}`, rowNumber: index + 1 }),
  );
  return { rows, hasNextPage, endCursor: hasNextPage ? "page-end" : null };
}

describe("MemberListResults", () => {
  it("should announce the count politely and show the table and the cards", () => {
    render(<MemberListResults query={FIRST_PAGE} page={pageOf(2, false)} />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("2 people found");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("should show the range and link to the next page while more rows follow", () => {
    render(<MemberListResults query={FIRST_PAGE} page={pageOf(30, true)} />);

    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 to 30");
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/members?after=page-end",
    );
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });

  it("should count from the earlier pages and link back on a later page", () => {
    render(
      <MemberListResults
        query={{ filters: EMPTY_MEMBER_LIST_FILTERS, cursors: ["first-end"] }}
        page={pageOf(6, false)}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Showing 31 to 36 of 36");
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/members");
  });

  it("should say no members match and offer to clear the search and filters", () => {
    render(<MemberListResults query={SEARCH_FIRST_PAGE} page={EMPTY_PAGE} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "No members match your search and filters.",
    );
    expect(screen.getByRole("link", { name: "Clear search and filters" })).toHaveAttribute(
      "href",
      "/members",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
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

  it("should say a later page is empty and offer the first page, not claim there are no members", () => {
    render(
      <MemberListResults
        query={{ filters: SEARCH_FIRST_PAGE.filters, cursors: ["first-end"] }}
        page={EMPTY_PAGE}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "No more members on this page. The list may have changed since it was opened.",
    );
    expect(screen.getByRole("link", { name: "Start again from the first page" })).toHaveAttribute(
      "href",
      "/members?q=nobody",
    );
    expect(screen.queryByText("There are no members for you to see yet.")).not.toBeInTheDocument();
  });
});
