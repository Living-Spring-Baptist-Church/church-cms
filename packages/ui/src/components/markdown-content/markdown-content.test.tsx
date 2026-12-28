import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MarkdownContent } from "./markdown-content";

describe("MarkdownContent", () => {
  it("should render nothing when the source is blank and no empty message is provided", () => {
    const { container } = render(<MarkdownContent source="   " />);
    expect(container).toBeEmptyDOMElement();
  });

  it("should render empty copy when the source is blank and emptyMessage is given", () => {
    render(<MarkdownContent source="   " emptyMessage="Nothing to preview yet." />);
    expect(screen.getByText("Nothing to preview yet.")).toBeInTheDocument();
  });

  it("should render formatted headings, lists, quotes, rules and safe links", () => {
    const source = [
      "# Heading One",
      "## Heading Two",
      "### Heading Three",
      "",
      "Visit [Church](https://example.church) and [About](/about) with **bold**, *italic* and `code`.",
      "",
      "- Alpha",
      "1. First",
      "> Scripture quote",
      "---",
    ].join("\n");

    render(<MarkdownContent source={source} />);

    expect(screen.getByRole("heading", { level: 2, name: "Heading One" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Heading Two" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 4, name: "Heading Three" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Church" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(screen.getByRole("link", { name: "About" })).not.toHaveAttribute("target");
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("Scripture quote")).toBeInTheDocument();
  });

  it("should shift heading levels when headingLevelOffset is set", () => {
    const source = ["# One", "## Two", "### Three"].join("\n");

    render(<MarkdownContent source={source} headingLevelOffset={2} />);

    expect(screen.getByRole("heading", { level: 4, name: "One" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 5, name: "Two" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 6, name: "Three" })).toBeInTheDocument();
  });

  it("should render raw HTML and unsafe link schemes as plain text", () => {
    render(<MarkdownContent source={"<script>alert(1)</script> [Click](javascript:alert(1))"} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
  });
});
