import { describe, expect, it } from "vitest";

import { isSafeMarkdownUrl, parseInlineMarkdown, parseMarkdown } from "./markdown.utils";

describe("isSafeMarkdownUrl", () => {
  it("should allow https, http, mailto and single-slash relative URLs", () => {
    expect(isSafeMarkdownUrl("https://example.church/about")).toBe(true);
    expect(isSafeMarkdownUrl("http://example.church")).toBe(true);
    expect(isSafeMarkdownUrl("mailto:office@example.church")).toBe(true);
    expect(isSafeMarkdownUrl("/history")).toBe(true);
  });

  it("should reject javascript, data, vbscript, protocol-relative and empty URLs", () => {
    expect(isSafeMarkdownUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMarkdownUrl("data:text/html,hi")).toBe(false);
    expect(isSafeMarkdownUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeMarkdownUrl("//evil.example")).toBe(false);
    expect(isSafeMarkdownUrl("   ")).toBe(false);
  });
});

describe("parseInlineMarkdown", () => {
  it("should parse bold, italic, code and safe links", () => {
    expect(parseInlineMarkdown("Read **bold**, *italic*, `code` and [Home](/history).")).toEqual([
      { type: "text", text: "Read " },
      { type: "strong", text: "bold" },
      { type: "text", text: ", " },
      { type: "em", text: "italic" },
      { type: "text", text: ", " },
      { type: "code", text: "code" },
      { type: "text", text: " and " },
      { type: "link", text: "Home", href: "/history" },
      { type: "text", text: "." },
    ]);
  });

  it("should keep unsafe links and raw HTML as plain text", () => {
    expect(parseInlineMarkdown("[bad](javascript:alert(1)) <script>x</script>")).toEqual([
      { type: "text", text: "[bad](javascript:alert(1))" },
      { type: "text", text: " <script>x</script>" },
    ]);
  });
});

describe("parseMarkdown", () => {
  it("should parse headings, paragraphs, lists, blockquotes and rules", () => {
    const markdown = [
      "# Main heading",
      "## Section",
      "### Subsection",
      "",
      "First line",
      "second line.",
      "",
      "- One",
      "- Two",
      "",
      "1. First",
      "2. Second",
      "",
      "> Quote line",
      "",
      "---",
    ].join("\n");

    expect(parseMarkdown(markdown)).toEqual([
      { type: "heading", level: 1, children: [{ type: "text", text: "Main heading" }] },
      { type: "heading", level: 2, children: [{ type: "text", text: "Section" }] },
      { type: "heading", level: 3, children: [{ type: "text", text: "Subsection" }] },
      { type: "paragraph", children: [{ type: "text", text: "First line second line." }] },
      {
        type: "unordered-list",
        items: [[{ type: "text", text: "One" }], [{ type: "text", text: "Two" }]],
      },
      {
        type: "ordered-list",
        items: [[{ type: "text", text: "First" }], [{ type: "text", text: "Second" }]],
      },
      { type: "blockquote", children: [{ type: "text", text: "Quote line" }] },
      { type: "hr" },
    ]);
  });

  it("should return an empty list for empty input", () => {
    expect(parseMarkdown("   \r\n  ")).toEqual([]);
  });
});
