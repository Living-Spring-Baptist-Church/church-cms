import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DepartmentSelect } from "./department-select";

describe("DepartmentSelect", () => {
  it("should list the departments after the placeholder", () => {
    render(<DepartmentSelect departments={[{ id: "d1", name: "Choir" }]} />);

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Choose a department",
      "Choir",
    ]);
    expect(screen.getByLabelText("Department")).toHaveAccessibleDescription(
      "Department heads lead one department.",
    );
  });

  it("should say plainly when no department exists yet", () => {
    render(<DepartmentSelect departments={[]} />);

    expect(screen.getByLabelText("Department")).toHaveAccessibleDescription(
      "No departments yet. Add one before inviting a department head.",
    );
  });
});
