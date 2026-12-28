import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LegalDocument } from "./legal-document";

describe("LegalDocument", () => {
  it("should render the heading, updated date, intro and sections", () => {
    render(
      <LegalDocument
        content={{
          pageTitle: "Sample Policy",
          heading: "Sample Policy",
          updatedLabel: "Last updated: December 2026",
          intro: "Plain explanation.",
          sections: [
            {
              id: "first",
              heading: "First section",
              paragraphs: ["Paragraph one.", "Paragraph two."],
            },
          ],
        }}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Sample Policy" })).toBeInTheDocument();
    expect(screen.getByText("Last updated: December 2026")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "First section" })).toBeInTheDocument();
    expect(screen.getByText("Paragraph one.")).toBeInTheDocument();
    expect(screen.getByText("Paragraph two.")).toBeInTheDocument();
  });
});
