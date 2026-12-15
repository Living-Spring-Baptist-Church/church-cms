import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import { describe, expect, it } from "vitest";

import { FormSelectField } from "./form-select-field";

const ROLE_OPTIONS = [
  { value: "usher", label: "Usher" },
  { value: "pastor", label: "Pastor" },
];

type RoleFormValues = { role: string };

function RoleForm() {
  const {
    control,
    formState: { touchedFields },
  } = useForm<RoleFormValues>();
  const chosenRole = useWatch({ control, name: "role" });
  const touchedState = touchedFields.role ? "touched" : "untouched";
  return (
    <form>
      <FormSelectField
        control={control}
        name="role"
        label="Role"
        placeholder="Choose"
        options={ROLE_OPTIONS}
      />
      <output>{`${chosenRole} ${touchedState}`}</output>
    </form>
  );
}

describe("FormSelectField", () => {
  it("should show the placeholder until a value is chosen, then put the value into the form", async () => {
    const user = userEvent.setup();
    render(<RoleForm />);
    const roleField = screen.getByRole("combobox", { name: "Role" });
    expect(roleField).toHaveTextContent("Choose");

    await chooseSelectOption(user, roleField, "Pastor");

    expect(roleField).toHaveTextContent("Pastor");
    expect(screen.getByRole("status")).toHaveTextContent("pastor");
  });

  it("should mark the field touched when focus leaves it", async () => {
    const user = userEvent.setup();
    render(<RoleForm />);

    await user.click(screen.getByRole("combobox", { name: "Role" }));
    await user.keyboard("{Escape}");
    await user.tab();

    expect(screen.getByRole("status")).toHaveTextContent(/ touched$/);
  });
});
