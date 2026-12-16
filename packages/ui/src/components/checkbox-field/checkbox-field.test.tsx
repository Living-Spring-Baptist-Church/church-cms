import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CheckboxField } from "./checkbox-field";

describe("CheckboxField", () => {
  it("should render a labelled checkbox with its name", () => {
    render(<CheckboxField label="Consent recorded" name="consentGiven" />);

    const checkbox = screen.getByRole("checkbox", { name: "Consent recorded" });
    expect(checkbox).toHaveAttribute("name", "consentGiven");
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveAttribute("aria-invalid", "false");
  });

  it("should pass change events through when the box is ticked", async () => {
    const handleChange = vi.fn();
    render(<CheckboxField label="No SMS" onChange={handleChange} />);

    await userEvent.click(screen.getByText("No SMS"));

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("checkbox", { name: "No SMS" })).toBeChecked();
  });

  it("should describe the box with its hint and error and mark it invalid", () => {
    render(<CheckboxField label="Consent" hint="Ask first" error="Record consent." />);

    const checkbox = screen.getByRole("checkbox", { name: "Consent" });
    expect(checkbox).toHaveAttribute("aria-invalid", "true");
    expect(checkbox).toHaveAccessibleDescription("Ask first Record consent.");
  });

  it("should use the id it is given", () => {
    render(<CheckboxField label="Adult" id="adult-box" />);

    expect(screen.getByRole("checkbox", { name: "Adult" })).toHaveAttribute("id", "adult-box");
  });
});
