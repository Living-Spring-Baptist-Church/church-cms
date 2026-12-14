import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Pagination, type PaginationLinkProps } from "./pagination";

const LABELS = {
  navigation: "Service pages",
  previous: "Previous",
  next: "Next",
  page: (page: number) => `Page ${String(page)}`,
  morePages: "More pages",
};

function hrefOf(page: number): string {
  return `/services?page=${String(page)}`;
}

function TrackedLink({ children, ...linkProps }: PaginationLinkProps) {
  return (
    <a data-tracked="true" {...linkProps}>
      {children}
    </a>
  );
}

describe("Pagination", () => {
  it("should be a named navigation with every page linked and the current one marked", () => {
    render(<Pagination currentPage={2} pageCount={3} getPageHref={hrefOf} labels={LABELS} />);

    const navigation = screen.getByRole("navigation", { name: "Service pages" });
    const pageTwo = within(navigation).getByRole("link", { name: "Page 2" });
    expect(pageTwo).toHaveAttribute("aria-current", "page");
    expect(pageTwo).toHaveTextContent("2");
    expect(within(navigation).getByRole("link", { name: "Page 1" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(within(navigation).getByRole("link", { name: "Page 3" })).toHaveAttribute(
      "href",
      "/services?page=3",
    );
  });

  it("should link Previous and Next to the pages either side", () => {
    render(<Pagination currentPage={2} pageCount={3} getPageHref={hrefOf} labels={LABELS} />);

    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/services?page=1",
    );
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/services?page=3");
  });

  it("should disable Previous on the first page and Next on the last", () => {
    const { rerender } = render(
      <Pagination currentPage={1} pageCount={3} getPageHref={hrefOf} labels={LABELS} />,
    );

    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Next" })).toBeInTheDocument();

    rerender(<Pagination currentPage={3} pageCount={3} getPageHref={hrefOf} labels={LABELS} />);

    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Previous" })).toBeInTheDocument();
  });

  it("should read out each gap of skipped pages and keep the last page reachable", () => {
    render(<Pagination currentPage={10} pageCount={20} getPageHref={hrefOf} labels={LABELS} />);

    expect(screen.getAllByText("More pages")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Page 20" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Page 5" })).not.toBeInTheDocument();
  });

  it("should hide the wide-only pages on narrow screens", () => {
    render(<Pagination currentPage={10} pageCount={20} getPageHref={hrefOf} labels={LABELS} />);

    expect(screen.getByRole("link", { name: "Page 9" }).closest("li")).toHaveClass(
      "hidden",
      "lg:flex",
    );
    expect(screen.getByRole("link", { name: "Page 10" }).closest("li")).not.toHaveClass("hidden");
  });

  it("should render the link component it is given, so apps keep client navigation", () => {
    render(
      <Pagination
        currentPage={1}
        pageCount={2}
        getPageHref={hrefOf}
        labels={LABELS}
        linkComponent={TrackedLink}
      />,
    );

    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute("data-tracked", "true");
  });

  it("should let a keyboard user tab through the links in order", async () => {
    render(<Pagination currentPage={2} pageCount={3} getPageHref={hrefOf} labels={LABELS} />);

    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Previous" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Page 1" })).toHaveFocus();
  });
});
