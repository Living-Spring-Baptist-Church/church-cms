import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SelectField } from "./select-field";

const OPTIONS = [
  { value: "usher", label: "Usher" },
  { value: "pastor", label: "Pastor" },
];

describe("SelectField", () => {
  it("should label the select and list the placeholder first", () => {
    render(<SelectField label="Role" options={OPTIONS} placeholder="Choose a role" />);

    const select = screen.getByRole("combobox", { name: "Role" });
    expect(select).toHaveValue("");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Choose a role",
      "Usher",
      "Pastor",
    ]);
  });

  it("should render without a placeholder and let the user choose", async () => {
    render(<SelectField label="Role" options={OPTIONS} />);

    await userEvent.selectOptions(screen.getByLabelText("Role"), "pastor");

    expect(screen.getByLabelText("Role")).toHaveValue("pastor");
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("should link the hint and show the error with the select marked invalid", () => {
    render(
      <SelectField label="Department" options={OPTIONS} hint="Pick one" error="Choose one." />,
    );

    const select = screen.getByLabelText("Department");
    expect(select).toBeInvalid();
    expect(select).toHaveAccessibleDescription("Pick one Choose one.");
  });

  it("should use a given id", () => {
    render(<SelectField label="Role" options={OPTIONS} id="role-select" />);

    expect(screen.getByLabelText("Role")).toHaveAttribute("id", "role-select");
  });
});
