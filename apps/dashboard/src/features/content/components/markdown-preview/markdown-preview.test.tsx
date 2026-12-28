import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MarkdownPreview } from "./markdown-preview";

describe("MarkdownPreview", () => {
  it("should render empty copy when the source is blank", () => {
    render(<MarkdownPreview source="   " />);
    expect(screen.getByText("Nothing to preview yet.")).toBeInTheDocument();
  });

  it("should delegate markdown rendering to the shared component", () => {
    render(
      <MarkdownPreview
        source={"# Parish Update\n\nRead [details](https://example.church) for Sunday."}
      />,
    );

    expect(screen.getByRole("heading", { level: 2, name: "Parish Update" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "details" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
  });
});
