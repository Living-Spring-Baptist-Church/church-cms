import { chooseSelectOption, openSelectOptions } from "@lbc/ui/testing/select-field";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import { describe, expect, it } from "vitest";

import type { DepartmentOption } from "@core/types/staff.types";

import { DepartmentSelect } from "./department-select";

const CHOIR: DepartmentOption = { id: "d1", name: "Choir" };

type DepartmentFormValues = { departmentId: string | null };

function DepartmentForm({ departments }: { departments: readonly DepartmentOption[] }) {
  const { control } = useForm<DepartmentFormValues>({ defaultValues: { departmentId: null } });
  const chosenDepartmentId = useWatch({ control, name: "departmentId" });
  return (
    <form>
      <DepartmentSelect departments={departments} control={control} name="departmentId" />
      <output>{chosenDepartmentId ?? "none"}</output>
    </form>
  );
}

function departmentField() {
  return screen.getByRole("combobox", { name: "Department" });
}

describe("DepartmentSelect", () => {
  it("should list the departments after the placeholder", async () => {
    render(<DepartmentForm departments={[CHOIR]} />);

    expect(departmentField()).toHaveTextContent("Choose a department");
    expect(departmentField()).toHaveAccessibleDescription("Department heads lead one department.");
    expect(await openSelectOptions(userEvent.setup(), departmentField())).toEqual([
      "Choose a department",
      "Choir",
    ]);
  });

  it("should put the chosen department id into the form", async () => {
    render(<DepartmentForm departments={[CHOIR]} />);

    await chooseSelectOption(userEvent.setup(), departmentField(), "Choir");

    expect(screen.getByRole("status")).toHaveTextContent(CHOIR.id);
    expect(departmentField()).toHaveTextContent("Choir");
  });

  it("should say plainly when no department exists yet", () => {
    render(<DepartmentForm departments={[]} />);

    expect(departmentField()).toHaveAccessibleDescription(
      "No departments yet. Add one before inviting a department head.",
    );
  });
});
