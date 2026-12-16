import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TextareaField } from "./textarea-field";

describe("TextareaField", () => {
  it("should label the text box and link its hint", () => {
    render(<TextareaField label="Allergies" hint="Food and medicine" />);

    expect(screen.getByLabelText("Allergies")).toHaveAccessibleDescription("Food and medicine");
  });

  it("should show the error with the text box marked invalid", () => {
    render(<TextareaField label="Note" error="Write the note first." />);

    const noteBox = screen.getByLabelText("Note");
    expect(noteBox).toBeInvalid();
    expect(noteBox).toHaveAccessibleDescription("Write the note first.");
  });

  it("should use the given id", () => {
    render(<TextareaField label="Note" id="pastoral-note" />);

    expect(screen.getByLabelText("Note")).toHaveAttribute("id", "pastoral-note");
  });
});
