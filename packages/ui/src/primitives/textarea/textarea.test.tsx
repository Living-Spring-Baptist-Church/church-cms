import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Textarea } from "./textarea";

describe("Textarea", () => {
  it("should render a text box that takes several lines", async () => {
    render(<Textarea aria-label="Notes" />);

    await userEvent.type(screen.getByRole("textbox", { name: "Notes" }), "One{Enter}Two");

    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("One\nTwo");
  });

  it("should merge extra classes", () => {
    render(<Textarea aria-label="Notes" className="min-h-48" />);

    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveClass("min-h-48");
  });
});
