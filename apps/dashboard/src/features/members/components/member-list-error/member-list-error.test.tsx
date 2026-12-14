import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListQuery } from "@core/types/members.types";
import { ERROR_MESSAGES } from "@core/errors/error-messages.data";

import { MemberListError } from "./member-list-error";

const SEARCH_FIRST_PAGE: MemberListQuery = {
  filters: { ...EMPTY_MEMBER_LIST_FILTERS, search: "ama" },
  page: 1,
  pageSize: 10,
};

describe("MemberListError", () => {
  it("should announce the plain message under a level two heading and retry the same address", () => {
    render(<MemberListError message={ERROR_MESSAGES.server} query={SEARCH_FIRST_PAGE} />);

    expect(
      screen.getByRole("heading", { level: 2, name: "The member list could not load" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(ERROR_MESSAGES.server);
    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
      "href",
      "/members?q=ama",
    );
  });

  it("should not offer the first page when already on it", () => {
    render(<MemberListError message={ERROR_MESSAGES.server} query={SEARCH_FIRST_PAGE} />);

    expect(
      screen.queryByRole("link", { name: "Start again from the first page" }),
    ).not.toBeInTheDocument();
  });

  it("should offer the first page of the same search and size when a later page fails", () => {
    render(
      <MemberListError
        message={ERROR_MESSAGES.server}
        query={{ ...SEARCH_FIRST_PAGE, page: 4, pageSize: 20 }}
      />,
    );

    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
      "href",
      "/members?q=ama&page=4&size=20",
    );
    expect(screen.getByRole("link", { name: "Start again from the first page" })).toHaveAttribute(
      "href",
      "/members?q=ama&size=20",
    );
  });
});
