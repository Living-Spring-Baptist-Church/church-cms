import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ContentFilterNav } from "./content-filter-nav";

describe("ContentFilterNav", () => {
  it("should mark the current kind and status pills and preserve the other filter in links", () => {
    render(<ContentFilterNav currentKind="page" currentStatus="draft" />);

    expect(screen.getByRole("link", { name: "Page" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Draft" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Announcement" })).toHaveAttribute(
      "href",
      "/content?kind=announcement&status=draft",
    );
    expect(screen.getByRole("link", { name: "Published" })).toHaveAttribute(
      "href",
      "/content?kind=page&status=published",
    );
  });
});
