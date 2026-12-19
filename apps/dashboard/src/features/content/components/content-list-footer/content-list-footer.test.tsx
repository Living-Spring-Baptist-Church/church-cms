import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ContentListFooter } from "./content-list-footer";

describe("ContentListFooter", () => {
  it("should render nothing on a single page", () => {
    const { container } = render(
      <ContentListFooter query={{ kind: "all", status: "all", after: null }} nextCursor={null} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("should link to first and next pages while keeping active filters", () => {
    render(
      <ContentListFooter
        query={{ kind: "page", status: "draft", after: "cur-1" }}
        nextCursor="cur-2"
      />,
    );
    expect(screen.getByRole("link", { name: "First page" })).toHaveAttribute(
      "href",
      "/content?kind=page&status=draft",
    );
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute(
      "href",
      "/content?kind=page&status=draft&after=cur-2",
    );
  });
});
