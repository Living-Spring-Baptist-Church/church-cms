import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CheckboxGroupField } from "./checkbox-group-field";

const OPTIONS = [
  { value: "usher", label: "Usher" },
  { value: "pastor", label: "Pastor" },
];

describe("CheckboxGroupField", () => {
  it("should group labelled checkboxes under the legend", () => {
    render(<CheckboxGroupField legend="Roles" name="roles" options={OPTIONS} />);

    const group = screen.getByRole("group", { name: "Roles" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Usher" })).toHaveAttribute("name", "roles");
    expect(screen.getByRole("checkbox", { name: "Pastor" })).toHaveAttribute("value", "pastor");
  });

  it("should pass change events through when a box is ticked", async () => {
    const handleChange = vi.fn();
    render(<CheckboxGroupField legend="Roles" options={OPTIONS} onChange={handleChange} />);

    await userEvent.click(screen.getByRole("checkbox", { name: "Pastor" }));

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("checkbox", { name: "Pastor" })).toBeChecked();
  });

  it("should describe the group with its hint and error", () => {
    render(
      <CheckboxGroupField
        legend="Roles"
        options={OPTIONS}
        hint="Pick any"
        error="Choose at least one role."
      />,
    );

    const group = screen.getByRole("group", { name: "Roles" });
    expect(group).toHaveAttribute("aria-invalid", "true");
    expect(group).toHaveAccessibleDescription("Pick any Choose at least one role.");
  });

  it("should not be invalid without an error", () => {
    render(<CheckboxGroupField legend="Roles" options={OPTIONS} />);

    expect(screen.getByRole("group", { name: "Roles" })).toHaveAttribute("aria-invalid", "false");
  });
});
