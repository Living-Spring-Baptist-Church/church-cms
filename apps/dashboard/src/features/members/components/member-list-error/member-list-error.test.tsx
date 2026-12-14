import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import { ERROR_MESSAGES } from "@core/errors/error-messages.data";

import { MemberListError } from "./member-list-error";

const SEARCH_FILTERS = { ...EMPTY_MEMBER_LIST_FILTERS, search: "ama" };

describe("MemberListError", () => {
  it("should announce the plain message under a level two heading and retry the same address", () => {
    render(
      <MemberListError
        message={ERROR_MESSAGES.server}
        query={{ filters: SEARCH_FILTERS, cursors: [] }}
      />,
    );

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
    render(
      <MemberListError
        message={ERROR_MESSAGES.server}
        query={{ filters: SEARCH_FILTERS, cursors: [] }}
      />,
    );

    expect(
      screen.queryByRole("link", { name: "Start again from the first page" }),
    ).not.toBeInTheDocument();
  });

  it("should offer the first page of the same search when a later page fails, such as a bad cursor", () => {
    render(
      <MemberListError
        message={ERROR_MESSAGES.server}
        query={{ filters: SEARCH_FILTERS, cursors: ["not-a-cursor"] }}
      />,
    );

    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
      "href",
      "/members?q=ama&after=not-a-cursor",
    );
    expect(screen.getByRole("link", { name: "Start again from the first page" })).toHaveAttribute(
      "href",
      "/members?q=ama",
    );
    expect(screen.queryByText(/decode|cursor/i)).not.toBeInTheDocument();
  });
});
