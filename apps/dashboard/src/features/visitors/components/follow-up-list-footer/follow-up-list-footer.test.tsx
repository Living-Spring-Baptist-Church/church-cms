import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FollowUpListFooter } from "./follow-up-list-footer";

describe("FollowUpListFooter", () => {
  it("should render nothing on a single page", () => {
    const { container } = render(
      <FollowUpListFooter query={{ filter: "all", after: null }} nextCursor={null} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("should link the next page and the first page, keeping the filter", () => {
    render(<FollowUpListFooter query={{ filter: "done", after: "c1" }} nextCursor="c2" />);

    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute(
      "href",
      "/follow-ups?status=done&after=c2",
    );
    expect(screen.getByRole("link", { name: "Back to the first page" })).toHaveAttribute(
      "href",
      "/follow-ups?status=done",
    );
  });
});
