import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ActionResult } from "@core/errors/app-error";

import { AddRoleForm } from "./add-role-form";

const STAFF_ID = "7f1c2a4e-1b2c-4d3e-8f90-1234567890ab";
const DEPARTMENT_ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function renderForm(result: ActionResult = { ok: true, data: undefined }) {
  const grantRole = vi.fn().mockResolvedValue(result);
  render(
    <AddRoleForm
      staffId={STAFF_ID}
      availableRoles={["pastor", "department_head"]}
      departments={[{ id: DEPARTMENT_ID, name: "Choir" }]}
      grantRole={grantRole}
    />,
  );
  return { grantRole };
}

describe("AddRoleForm", () => {
  it("should offer only the available roles", () => {
    renderForm();

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Choose a role",
      "Pastor",
      "Department head",
    ]);
  });

  it("should grant the chosen role and confirm it", async () => {
    const { grantRole } = renderForm();

    await userEvent.selectOptions(screen.getByLabelText("Add a role"), "pastor");
    await userEvent.click(screen.getByRole("button", { name: "Add role" }));

    expect(grantRole).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      role: "pastor",
      departmentId: null,
    });
    expect(await screen.findByText("Role added.")).toBeInTheDocument();
  });

  it("should require a department for department head", async () => {
    const { grantRole } = renderForm();

    await userEvent.selectOptions(screen.getByLabelText("Add a role"), "department_head");
    await userEvent.click(screen.getByRole("button", { name: "Add role" }));

    expect(await screen.findByText("Choose the department they lead.")).toBeInTheDocument();
    expect(grantRole).not.toHaveBeenCalled();

    await userEvent.selectOptions(screen.getByLabelText("Department"), DEPARTMENT_ID);
    await userEvent.click(screen.getByRole("button", { name: "Add role" }));

    expect(grantRole).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      role: "department_head",
      departmentId: DEPARTMENT_ID,
    });
  });

  it("should ask for a role when none is chosen", async () => {
    const { grantRole } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Add role" }));

    expect(await screen.findByText("Choose a role.")).toBeInTheDocument();
    expect(grantRole).not.toHaveBeenCalled();
  });

  it("should show the plain message when the role is refused", async () => {
    renderForm({
      ok: false,
      error: {
        code: "staff_role_already_granted",
        message: "This staff member already has that role.",
      },
    });

    await userEvent.selectOptions(screen.getByLabelText("Add a role"), "pastor");
    await userEvent.click(screen.getByRole("button", { name: "Add role" }));

    expect(await screen.findByText("This staff member already has that role.")).toBeInTheDocument();
  });
});
